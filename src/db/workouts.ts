import { db } from './db'
import type { TemplateSet, Workout, WorkoutExercise } from './types'

/** Number of (blank) sets an exercise gets when it's added to a template. */
export const DEFAULT_SETS = 3
/** Upper limit of sets per exercise in a template. */
export const MAX_SETS = 20
/** Highest accepted target weight (kg) and reps; guards against typos like 6000. */
export const MAX_WEIGHT_KG = 1000
export const MAX_REPS = 999
/** Longest accepted duration for a time exercise: 59:59. */
export const MAX_DURATION_SEC = 59 * 60 + 59

export const blankSet = (): TemplateSet => ({ weightKg: null, reps: null })

/**
 * Returns the name of another template that already uses `name` (case-insensitive),
 * or undefined if the name is free. `exceptId` = the template being edited.
 */
export async function findDuplicateWorkoutName(name: string, exceptId?: number): Promise<string | undefined> {
  const lower = name.trim().toLowerCase()
  const duplicate = await db.workouts.filter((w) => w.id !== exceptId && w.name.toLowerCase() === lower).first()
  return duplicate?.name
}

/** Creates (no id) or updates (id) a template. Returns its id. */
export async function saveWorkout(id: number | undefined, name: string, exercises: WorkoutExercise[]): Promise<number> {
  const now = Date.now()
  if (id != null) {
    await db.workouts.update(id, { name, exercises, updatedAt: now })
    return id
  }
  // `++id` tables always return the generated key; the type just can't express that.
  return (await db.workouts.add({ name, exercises, createdAt: now, updatedAt: now } satisfies Workout))!
}

/**
 * Deletes a template. Past sessions are untouched: they keep their own copy of the
 * template name (Session.workoutName), so history never changes.
 */
export async function deleteWorkout(id: number): Promise<void> {
  await db.workouts.delete(id)
}

/**
 * Deletes an exercise from the library and removes it from every template that uses it,
 * in one transaction, so a template can never point at an exercise that no longer exists.
 * Logged sets (SetLog) are kept, like the rest of the history.
 */
export async function deleteExercise(exerciseId: number): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, async () => {
    await db.exercises.delete(exerciseId)
    const now = Date.now()
    await db.workouts
      .filter((w) => w.exercises.some((e) => e.exerciseId === exerciseId))
      .modify((w) => {
        w.exercises = w.exercises.filter((e) => e.exerciseId !== exerciseId)
        w.updatedAt = now
      })
  })
}
