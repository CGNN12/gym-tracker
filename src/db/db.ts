import Dexie, { type EntityTable } from 'dexie'
import { SEED_EXERCISES } from './seedExercises'
import type { Exercise, Session, SetLog, Workout } from './types'

/**
 * The app's only database: IndexedDB in the browser, wrapped by Dexie.
 * Nothing leaves the device — there is no backend.
 */
export const db = new Dexie('gym-tracker') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  sessions: EntityTable<Session, 'id'>
  setLogs: EntityTable<SetLog, 'id'>
}

// Schema syntax: the first entry is the primary key ("++id" = auto-increment),
// the rest are indexes (fields we can query/sort by). Fields not listed here are
// still stored — they just can't be queried efficiently.
// Changing this later means adding db.version(2) with a migration, never editing version(1).
db.version(1).stores({
  exercises: '++id, name, muscleGroup',
  workouts: '++id, name, updatedAt',
  // finishedAt is deliberately not indexed: IndexedDB skips null keys, so an index
  // could never find the in-progress session (finishedAt === null).
  sessions: '++id, workoutId, startedAt',
  // The compound index answers "latest sets for exercise X" (previous-performance hints).
  setLogs: '++id, sessionId, exerciseId, [exerciseId+completedAt]',
})

// Runs exactly once, when the database is created for the first time on this device.
db.on('populate', (tx) => {
  tx.table('exercises').bulkAdd(SEED_EXERCISES.map((e) => ({ ...e, isCustom: false })))
})

/**
 * Ask the browser to mark our storage as "persistent" so it is never evicted
 * automatically when the device is low on space. Chrome on Android grants this
 * silently for installed PWAs; otherwise it may return false (data still works,
 * it's just best-effort).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}
