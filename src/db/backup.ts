import { db, upgradeExerciseToV2 } from './db'
import type { Exercise, Session, SetLog, Workout } from './types'

/** Marks a file as ours, so a random JSON file is never mistaken for a backup. */
const APP_ID = 'gym-tracker'
/** Version of the file layout itself (not the database schema). Bump on breaking changes. */
const FORMAT = 1

/** A backup file: the whole database, ids included (sessions and set logs point at them). */
export interface Backup {
  app: typeof APP_ID
  format: number
  /** db.verno at export time. A backup from a newer schema can't be restored by an older app. */
  schemaVersion: number
  exportedAt: number
  data: {
    exercises: Exercise[]
    workouts: Workout[]
    sessions: Session[]
    setLogs: SetLog[]
  }
}

/** What a backup contains, shown before restoring. */
export interface BackupSummary {
  exportedAt: number
  exercises: number
  workouts: number
  sessions: number
}

export const summarize = (b: Backup): BackupSummary => ({
  exportedAt: b.exportedAt,
  exercises: b.data.exercises.length,
  workouts: b.data.workouts.length,
  sessions: b.data.sessions.length,
})

/**
 * Reads the whole database in one transaction (a consistent snapshot). A workout in
 * progress is left out: it isn't history yet, and restoring it later would resume a
 * long-gone workout.
 */
export async function createBackup(): Promise<Backup> {
  return db.transaction('r', [db.exercises, db.workouts, db.sessions, db.setLogs], async () => {
    const [exercises, workouts, sessions, setLogs] = await Promise.all([
      db.exercises.toArray(),
      db.workouts.toArray(),
      db.sessions.filter((s) => s.finishedAt !== null).toArray(),
      db.setLogs.toArray(),
    ])
    return backupOf({ exercises, workouts, sessions, setLogs })
  })
}

/** Wraps data in the backup layout (also used for the cloud copy downloaded on a fresh install). */
export const backupOf = (data: Backup['data']): Backup => ({
  app: APP_ID,
  format: FORMAT,
  schemaVersion: db.verno,
  exportedAt: Date.now(),
  data,
})

/**
 * How the backup file is labelled. The content is the same JSON either way:
 * - 'json': for Download.
 * - 'txt': for Share. Chrome only shares a fixed list of file types (images, video, audio,
 *   pdf, txt, csv…); .json isn't on it, so sharing it is rejected with NotAllowedError.
 * Restore checks the content, not the name, so both open fine.
 */
export type BackupFileKind = 'json' | 'txt'

/** e.g. "gym-tracker-backup-2026-10-02.json" (local date). */
export function backupFileName(exportedAt: number, kind: BackupFileKind = 'json'): string {
  const d = new Date(exportedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${APP_ID}-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.${kind}`
}

export function backupFile(backup: Backup, kind: BackupFileKind = 'json'): File {
  return new File([JSON.stringify(backup)], backupFileName(backup.exportedAt, kind), {
    type: kind === 'json' ? 'application/json' : 'text/plain',
  })
}

/** Thrown for files that can't be restored; the message is shown to the user as is. */
export class BackupError extends Error {}

/**
 * Parses and checks a backup file. Throws BackupError with a readable message if it isn't
 * one of ours, comes from a newer app version, or is damaged. Checks every row's required
 * fields, so a restore can never leave the app with data it can't display.
 */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError("This file isn't a Gym Tracker backup.")
  }
  if (!isObject(raw) || raw.app !== APP_ID || !isObject(raw.data)) {
    throw new BackupError("This file isn't a Gym Tracker backup.")
  }
  if (typeof raw.format !== 'number' || typeof raw.schemaVersion !== 'number' || typeof raw.exportedAt !== 'number') {
    throw new BackupError('This backup is damaged.')
  }
  if (raw.format > FORMAT || raw.schemaVersion > db.verno) {
    throw new BackupError('This backup was made by a newer version of the app. Update the app first.')
  }

  const { exercises, workouts, sessions, setLogs } = raw.data
  const valid =
    rowsOk(exercises, isExercise) && rowsOk(workouts, isWorkout) && rowsOk(sessions, isSession) && rowsOk(setLogs, isSetLog)
  if (!valid) throw new BackupError('This backup is damaged.')

  return upgrade(raw as unknown as Backup)
}

/** Brings a backup from an older database schema up to the current one. */
function upgrade(backup: Backup): Backup {
  if (backup.schemaVersion < 2) backup.data.exercises.forEach(upgradeExerciseToV2)
  backup.schemaVersion = db.verno
  return backup
}

/**
 * Replaces everything on this device with the backup, in one transaction: if anything
 * fails, nothing changes. Refused while a workout is in progress (it would be wiped).
 */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', [db.exercises, db.workouts, db.sessions, db.setLogs], async () => {
    const active = await db.sessions.filter((s) => s.finishedAt === null).count()
    if (active > 0) throw new BackupError('Finish or cancel your workout first.')

    await Promise.all([db.exercises.clear(), db.workouts.clear(), db.sessions.clear(), db.setLogs.clear()])
    await Promise.all([
      db.exercises.bulkAdd(backup.data.exercises),
      db.workouts.bulkAdd(backup.data.workouts),
      db.sessions.bulkAdd(backup.data.sessions),
      db.setLogs.bulkAdd(backup.data.setLogs),
    ])
  })
}

// --- validation helpers ---

type Row = Record<string, unknown>

const isObject = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0
const isNumOrNull = (v: unknown) => v === null || isNum(v)
const isNumOrMissing = (v: unknown) => v === undefined || isNum(v)

/** An array of rows that all pass `check`, with no duplicate ids. */
function rowsOk(rows: unknown, check: (r: Row) => boolean): boolean {
  if (!Array.isArray(rows)) return false
  const ids = new Set<number>()
  for (const r of rows) {
    if (!isObject(r) || !isId(r.id) || ids.has(r.id) || !check(r)) return false
    ids.add(r.id)
  }
  return true
}

const isExercise = (r: Row) =>
  typeof r.name === 'string' &&
  typeof r.muscleGroup === 'string' &&
  typeof r.equipment === 'string' &&
  isNum(r.defaultRestSec) &&
  (r.tracking === undefined || r.tracking === 'time') &&
  typeof r.isCustom === 'boolean'

const isExerciseRow = (e: unknown, setOk: (s: Row) => boolean) =>
  isObject(e) && isId(e.exerciseId) && isNum(e.restSec) && Array.isArray(e.sets) && e.sets.every((s) => isObject(s) && setOk(s))

const isTemplateSet = (s: Row) =>
  isNumOrNull(s.weightKg) && isNumOrNull(s.reps) && isNumOrMissing(s.durationSec)

/** A template has every field the app needs (used for templates the coach edited in the cloud). */
export const isValidWorkout = (w: unknown): w is Workout => isObject(w) && isId(w.id) && isWorkout(w)

const isWorkout = (r: Row) =>
  typeof r.name === 'string' &&
  isNum(r.createdAt) &&
  isNum(r.updatedAt) &&
  isNumOrMissing(r.order) &&
  Array.isArray(r.exercises) &&
  r.exercises.every((e) => isExerciseRow(e, isTemplateSet))

const isSessionSet = (s: Row) =>
  isObject(s.target) &&
  isTemplateSet(s.target) &&
  isNumOrNull(s.weightKg) &&
  isNumOrNull(s.reps) &&
  isNumOrMissing(s.durationSec) &&
  isNumOrNull(s.rir) &&
  isNumOrNull(s.completedAt)

// Only finished workouts are ever exported, so finishedAt must be a number.
const isSession = (r: Row) =>
  (r.workoutId === null || isId(r.workoutId)) &&
  typeof r.workoutName === 'string' &&
  isNum(r.startedAt) &&
  isNum(r.finishedAt) &&
  Array.isArray(r.exercises) &&
  // A session exercise may also carry the note written during the workout.
  r.exercises.every((e) => isExerciseRow(e, isSessionSet) && isObject(e) && (e.note === undefined || typeof e.note === 'string'))

const isSetLog = (r: Row) =>
  isId(r.sessionId) &&
  isId(r.exerciseId) &&
  isNum(r.setIndex) &&
  isNum(r.weightKg) &&
  isNum(r.reps) &&
  isNumOrMissing(r.durationSec) &&
  isNumOrNull(r.rir) &&
  isNum(r.completedAt)
