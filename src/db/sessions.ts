import Dexie from 'dexie'
import { sync } from '../sync/sync'
import { db } from './db'
import type { RestTimer, Session, SessionExercise, SessionSet, SetLog, Workout } from './types'

/** Upper limit for RIR (reps in reserve). */
export const MAX_RIR = 10

/**
 * A set counts as "ready to tick" once both weight and reps are filled in, or its
 * duration for time exercises (those never have weight or reps).
 */
export const isSetReady = (set: SessionSet): boolean =>
  set.durationSec != null || (set.weightKg != null && set.reps != null)

/**
 * The workout in progress, or undefined. There is at most one.
 * (sessions.finishedAt can't be indexed — IndexedDB skips null keys — so this scans the
 * table. It's small: one row per workout ever done.)
 */
export function getActiveSession(): Promise<Session | undefined> {
  return db.sessions.filter((s) => s.finishedAt === null).first()
}

/**
 * Starts a workout from a template: copies its exercises and set targets into a new
 * session. If a workout is already in progress, nothing is created and that one is
 * returned instead (the caller decides what to tell the user).
 */
export async function startSession(workout: Workout): Promise<{ session: Session; alreadyActive: boolean }> {
  return db.transaction('rw', db.sessions, async () => {
    const active = await getActiveSession()
    if (active) return { session: active, alreadyActive: true }

    const session: Session = {
      workoutId: workout.id ?? null,
      workoutName: workout.name,
      exercises: workout.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        restSec: e.restSec,
        sets: e.sets.map((target) => ({
          target,
          weightKg: null,
          reps: null,
          rir: null,
          completedAt: null,
          ...(target.warmup ? { warmup: true } : {}),
        })),
      })),
      startedAt: Date.now(),
      finishedAt: null,
    }
    session.id = await db.sessions.add(session)
    return { session, alreadyActive: false }
  })
}

/** Saves the live state of a workout in progress (sets and rest countdown). Called on every change. */
export async function saveSessionState(id: number, exercises: SessionExercise[], rest: RestTimer | null): Promise<void> {
  await db.sessions.update(id, { exercises, rest })
}

/** Cancels a workout in progress: it's deleted and leaves no trace in the history. */
export async function cancelSession(id: number): Promise<void> {
  await db.sessions.delete(id)
}

/**
 * Finishes a workout: only completed sets are kept. Each one becomes a SetLog (numbered
 * 0, 1, 2… per exercise, in order; "Previous" matches warm-ups and working sets
 * separately, see matchPrevious). Every exercise stays in the session, in order: one
 * without a completed set is kept with `sets: []`, so the summary and history can show it
 * as "Not done" (it writes no SetLog, so Previous and the totals don't change).
 * Everything happens in one transaction, so a half-saved workout is impossible.
 */
export async function finishSession(id: number, exercises: SessionExercise[]): Promise<void> {
  const done: SessionExercise[] = exercises.map((e) => ({
    ...e,
    sets: e.sets.filter((s) => s.completedAt != null && isSetReady(s)),
  }))

  const logs: SetLog[] = done.flatMap((e) =>
    e.sets.map((s, setIndex) => ({
      sessionId: id,
      exerciseId: e.exerciseId,
      setIndex,
      // A time set has no weight or reps: they're logged as 0 next to its duration.
      weightKg: s.weightKg ?? 0,
      reps: s.reps ?? 0,
      ...(s.durationSec != null ? { durationSec: s.durationSec } : {}),
      rir: s.rir,
      completedAt: s.completedAt!,
      ...(s.warmup ? { warmup: true } : {}),
    })),
  )

  await db.transaction('rw', db.sessions, db.setLogs, async () => {
    await db.setLogs.bulkAdd(logs)
    await db.sessions.update(id, { exercises: done, rest: null, finishedAt: Date.now() })
  })
  void sync()
}

/**
 * For each exercise: the sets from the last finished workout that included it, in set
 * order. Exercises never done before are missing from the map.
 * (SetLogs are only written on Finish, so the workout in progress never counts as "last time".)
 */
export async function getPreviousSets(exerciseIds: number[]): Promise<Map<number, SetLog[]>> {
  const entries = await Promise.all(
    exerciseIds.map(async (exerciseId) => {
      // The newest log of this exercise, via the [exerciseId+completedAt] index…
      const latest = await db.setLogs
        .where('[exerciseId+completedAt]')
        .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
        .last()
      if (!latest) return null
      // …tells us which workout that was; take all of this exercise's sets from it.
      const sets = await db.setLogs
        .where('sessionId')
        .equals(latest.sessionId)
        .filter((l) => l.exerciseId === exerciseId)
        .sortBy('setIndex')
      return [exerciseId, sets] as const
    }),
  )
  return new Map(entries.filter((e) => e != null))
}

/**
 * Deletes a finished workout from the history, with its logged sets, in one transaction.
 * "Previous" then falls back to the workout before it.
 */
export async function deleteSession(id: number): Promise<void> {
  await db.transaction('rw', db.sessions, db.setLogs, async () => {
    await db.setLogs.where('sessionId').equals(id).delete()
    await db.sessions.delete(id)
  })
}
