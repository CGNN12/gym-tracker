import { useSyncExternalStore } from 'react'
import { createBackup } from '../db/backup'
import type { Exercise, Session, SetLog, Workout } from '../db/types'
import { supabase } from './supabase'

/**
 * Keeps a copy of this phone's data in Supabase. The phone stays the source of truth:
 * each sync makes the cloud match it (upserts what's here, deletes what isn't). The
 * workout in progress never leaves the phone. Offline or signed out = silently skipped.
 */

export interface SyncState {
  /** The signed-in account; null = signed out, undefined = not known yet (app just opened). */
  email: string | null | undefined
  lastSyncedAt: number | null
  syncing: boolean
  error: string | null
}

const LAST_SYNCED_KEY = 'gym-tracker:lastSyncedAt'
/** Set after a backup restore: the next sync re-sends every workout, not just the new ones. */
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

/** Called once at startup: sync on open, on sign-in and whenever the phone gets back online. */
export function initSync() {
  supabase.auth.onAuthStateChange((event, session) => {
    setState({ email: session?.user.email ?? null })
    // Supabase calls must not run inside this callback (they'd wait on each other), hence the timeout.
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') setTimeout(sync)
  })
  window.addEventListener('online', () => void sync())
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

    // A fresh install has nothing but the built-in exercises. Mirroring it would wipe the cloud.
    if (workouts.length === 0 && sessions.length === 0 && (remoteWorkouts.size > 0 || remoteSessions.size > 0)) {
      setState({ error: 'This phone has no data yet, so the cloud copy was left untouched.' })
      return
    }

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
    const now = Date.now()
    writeStorage(LAST_SYNCED_KEY, String(now))
    setState({ lastSyncedAt: now, error: null })
  } catch {
    setState({ error: "Couldn't sync. It'll try again later." })
  } finally {
    setState({ syncing: false })
  }
}

type Table = 'exercises' | 'workouts' | 'sessions' | 'set_logs'

/** Supabase returns at most 1000 rows per request, so bigger reads and writes go in pages. */
const PAGE = 1000

async function remoteIds(table: Table): Promise<Set<number>> {
  const ids = new Set<number>()
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('id')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    data.forEach((r) => ids.add(r.id))
    if (data.length < PAGE) return ids
  }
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
