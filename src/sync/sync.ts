import { useSyncExternalStore } from 'react'
import { backupOf, createBackup, isValidWorkout, parseBackup, restoreBackup } from '../db/backup'
import { db } from '../db/db'
import type { Exercise, Session, SetLog, Workout } from '../db/types'
import { supabase } from './supabase'

/**
 * Keeps a copy of this phone's data in Supabase. The phone stays the source of truth:
 * each sync makes the cloud match it (upserts what's here, deletes what isn't). The one
 * thing that comes back is templates edited in the cloud (the coach's set targets): newer
 * ones are pulled first. A fresh install downloads the cloud copy instead. The workout in
 * progress never leaves the phone. Offline or signed out = silently skipped.
 */

export interface SyncState {
  /** The signed-in account; null = signed out, undefined = not known yet (app just opened). */
  email: string | null | undefined
  lastSyncedAt: number | null
  syncing: boolean
  error: string | null
}

const LAST_SYNCED_KEY = 'gym-tracker:lastSyncedAt'
/**
 * Set after a backup restore: the next sync re-sends every workout, not just the new ones,
 * and pulls nothing (the backup wins over the cloud).
 */
const FULL_SYNC_KEY = 'gym-tracker:fullSync'

let state: SyncState = { email: undefined, lastSyncedAt: readNumber(LAST_SYNCED_KEY), syncing: false, error: null }
const listeners = new Set<() => void>()

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

/** The sync state, live (for the Settings card). */
export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

let running: Promise<void> | null = null
let again = false

/**
 * Syncs now. Never throws (a failure shows up in SyncState.error). If a sync is already
 * running, one more runs right after it, so a change made meanwhile isn't missed.
 */
export function sync(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await run()
    } while (again)
  })().finally(() => (running = null))
  return running
}

/** After a backup restore: the restored workouts may reuse ids the cloud already has. */
export function requestFullSync() {
  writeStorage(FULL_SYNC_KEY, '1')
}

/**
 * Called once at startup: sync on open, on sign-in, whenever the phone gets back online and
 * when the app comes back to the foreground (an installed app usually stays open in the
 * background, so "on open" alone would rarely bring in the coach's new targets).
 */
export function initSync() {
  supabase.auth.onAuthStateChange((event, session) => {
    setState({ email: session?.user.email ?? null })
    // Supabase calls must not run inside this callback (they'd wait on each other), hence the timeout.
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') setTimeout(sync)
  })
  window.addEventListener('online', () => void sync())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync()
  })
}

/** Signs in (a sync starts by itself, see initSync). Returns an error message, or null. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (!error) return null
  return error.code === 'invalid_credentials' ? 'Wrong email or password.' : "Couldn't sign in. Check your connection."
}

/** Signs out on this phone only (works offline too). The data on the phone stays. */
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' })
  removeStorage(LAST_SYNCED_KEY)
  setState({ lastSyncedAt: null, error: null })
}

async function run() {
  if (!navigator.onLine) return
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) return

  setState({ syncing: true })
  try {
    const userId = session.user.id
    const full = readStorage(FULL_SYNC_KEY) === '1'
    // One consistent snapshot of the finished data (the same one a backup file gets).
    const { exercises, workouts, sessions, setLogs } = (await createBackup()).data
    const [remoteExercises, remoteWorkouts, remoteSessions, remoteSetLogs] = await Promise.all(
      (['exercises', 'workouts', 'sessions', 'set_logs'] as const).map(remoteIds),
    )

    // A fresh install has nothing but the built-in exercises: mirroring it would wipe the
    // cloud, so the cloud copy comes down instead.
    if (workouts.length === 0 && sessions.length === 0 && (remoteWorkouts.size > 0 || remoteSessions.size > 0)) {
      await download()
      finishRun(null)
      return
    }

    const skipped = full ? 0 : await pullWorkouts(workouts)

    // Finished workouts never change, so normally only the new ones are sent.
    const isNew = (remote: Set<number>) => (r: { id?: number }) => full || !remote.has(r.id!)
    await Promise.all([
      upsert('exercises', exercises.map((e) => exerciseRow(e, userId))),
      upsert('workouts', workouts.map((w) => workoutRow(w, userId))),
      upsert('sessions', sessions.filter(isNew(remoteSessions)).map((s) => sessionRow(s, userId))),
      upsert('set_logs', setLogs.filter(isNew(remoteSetLogs)).map((l) => setLogRow(l, userId))),
    ])
    await Promise.all([
      deleteMissing('exercises', remoteExercises, exercises),
      deleteMissing('workouts', remoteWorkouts, workouts),
      deleteMissing('sessions', remoteSessions, sessions),
      deleteMissing('set_logs', remoteSetLogs, setLogs),
    ])

    if (full) removeStorage(FULL_SYNC_KEY)
    finishRun(skipped > 0 ? "A template from the cloud was damaged, so this phone's version was kept." : null)
  } catch {
    setState({ error: "Couldn't sync. It'll try again later." })
  } finally {
    setState({ syncing: false })
  }
}

function finishRun(error: string | null) {
  const now = Date.now()
  writeStorage(LAST_SYNCED_KEY, String(now))
  setState({ lastSyncedAt: now, error })
}

/**
 * Applies templates that are newer in the cloud (edited there, e.g. the coach's set targets):
 * name and exercises only, the list order stays this phone's. Updates `local` in place, so
 * the mirror that follows sends them back unchanged. Templates missing here were deleted on
 * this phone and aren't brought back. Returns how many were skipped as damaged.
 */
async function pullWorkouts(local: Workout[]): Promise<number> {
  const byId = new Map(local.map((w) => [w.id!, w]))
  const newer = (await selectAll('workouts', 'id, name, exercises, updated_at')).filter(
    (r) => byId.has(r.id) && r.updated_at > byId.get(r.id)!.updatedAt,
  )
  let skipped = 0
  const pulled: Workout[] = []
  for (const r of newer) {
    const w = { ...byId.get(r.id)!, name: r.name, exercises: r.exercises, updatedAt: r.updated_at }
    // Broken data written in the cloud must never reach the app; the mirror then replaces it.
    if (isValidWorkout(w)) pulled.push(w)
    else skipped++
  }
  if (pulled.length === 0) return skipped

  await db.transaction('rw', db.workouts, async () => {
    for (const w of pulled) {
      // Edited (or deleted) on this phone since the snapshot: the phone's newer version wins.
      const current = await db.workouts.get(w.id!)
      if (!current || current.updatedAt >= w.updatedAt) continue
      await db.workouts.update(w.id!, { name: w.name, exercises: w.exercises, updatedAt: w.updatedAt })
      local[local.indexOf(byId.get(w.id!)!)] = w
    }
  })
  return skipped
}

/**
 * Replaces this phone's data with the cloud copy (fresh install). Goes the same way as
 * restoring a backup file: checked first, then written in one transaction.
 */
async function download() {
  const [exercises, workouts, sessions, setLogs] = await Promise.all([
    selectAll('exercises', '*'),
    selectAll('workouts', '*'),
    selectAll('sessions', '*'),
    selectAll('set_logs', '*'),
  ])
  const backup = backupOf({
    exercises: exercises.map(fromExerciseRow),
    workouts: workouts.map(fromWorkoutRow),
    sessions: sessions.map(fromSessionRow),
    setLogs: setLogs.map(fromSetLogRow),
  })
  // Through JSON, exactly like a backup file, so the same checks apply.
  await restoreBackup(parseBackup(JSON.stringify(backup)))
}

type Table = 'exercises' | 'workouts' | 'sessions' | 'set_logs'

/** Supabase returns at most 1000 rows per request, so bigger reads and writes go in pages. */
const PAGE = 1000

// Rows come back untyped (no generated database types); the mappers below give them shape.
type RemoteRow = Record<string, any>

async function selectAll(table: Table, columns: string): Promise<RemoteRow[]> {
  const rows: RemoteRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data as unknown as RemoteRow[]))
    if (data.length < PAGE) return rows
  }
}

async function remoteIds(table: Table): Promise<Set<number>> {
  return new Set((await selectAll(table, 'id')).map((r) => r.id as number))
}

async function upsert(table: Table, rows: object[]) {
  for (let i = 0; i < rows.length; i += PAGE) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + PAGE), { onConflict: 'user_id,id' })
    if (error) throw error
  }
}

async function deleteMissing(table: Table, remote: Set<number>, local: { id?: number }[]) {
  const here = new Set(local.map((r) => r.id))
  const gone = [...remote].filter((id) => !here.has(id))
  // Ids go in the URL, so keep each request short.
  for (let i = 0; i < gone.length; i += 200) {
    const { error } = await supabase.from(table).delete().in('id', gone.slice(i, i + 200))
    if (error) throw error
  }
}

// --- Dexie row → Supabase row (snake_case; missing optional fields become null) ---

const exerciseRow = (e: Exercise, userId: string) => ({
  id: e.id,
  user_id: userId,
  name: e.name,
  muscle_group: e.muscleGroup,
  equipment: e.equipment,
  default_rest_sec: e.defaultRestSec,
  tracking: e.tracking ?? null,
  is_custom: e.isCustom,
})

const workoutRow = (w: Workout, userId: string) => ({
  id: w.id,
  user_id: userId,
  name: w.name,
  exercises: w.exercises,
  created_at: w.createdAt,
  updated_at: w.updatedAt,
  sort_order: w.order ?? null,
})

const sessionRow = (s: Session, userId: string) => ({
  id: s.id,
  user_id: userId,
  workout_id: s.workoutId,
  workout_name: s.workoutName,
  exercises: s.exercises,
  started_at: s.startedAt,
  finished_at: s.finishedAt,
})

const setLogRow = (l: SetLog, userId: string) => ({
  id: l.id,
  user_id: userId,
  session_id: l.sessionId,
  exercise_id: l.exerciseId,
  set_index: l.setIndex,
  weight_kg: l.weightKg,
  reps: l.reps,
  duration_sec: l.durationSec ?? null,
  rir: l.rir,
  completed_at: l.completedAt,
  warmup: l.warmup ?? null,
})

// --- Supabase row → Dexie row (null optional fields are left out, as the app stores them) ---

const fromExerciseRow = (r: RemoteRow): Exercise => ({
  id: r.id,
  name: r.name,
  muscleGroup: r.muscle_group,
  equipment: r.equipment,
  defaultRestSec: r.default_rest_sec,
  ...(r.tracking ? { tracking: r.tracking } : {}),
  isCustom: r.is_custom,
})

const fromWorkoutRow = (r: RemoteRow): Workout => ({
  id: r.id,
  name: r.name,
  exercises: r.exercises,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  ...(r.sort_order != null ? { order: r.sort_order } : {}),
})

const fromSessionRow = (r: RemoteRow): Session => ({
  id: r.id,
  workoutId: r.workout_id,
  workoutName: r.workout_name,
  exercises: r.exercises,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
})

const fromSetLogRow = (r: RemoteRow): SetLog => ({
  id: r.id,
  sessionId: r.session_id,
  exerciseId: r.exercise_id,
  setIndex: r.set_index,
  // numeric columns may come back as strings
  weightKg: Number(r.weight_kg),
  reps: r.reps,
  ...(r.duration_sec != null ? { durationSec: r.duration_sec } : {}),
  rir: r.rir,
  completedAt: r.completed_at,
  ...(r.warmup ? { warmup: true } : {}),
})

// --- localStorage (may be blocked; sync still works, it just forgets these) ---

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function readNumber(key: string): number | null {
  const v = Number(readStorage(key))
  return v > 0 ? v : null
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignored, see above.
  }
}

function removeStorage(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignored, see above.
  }
}
