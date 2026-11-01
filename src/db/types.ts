export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abs',
  'Full Body',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EQUIPMENT = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Smith Machine',
  'EZ Bar',
  'Kettlebell',
  'Band',
] as const

export type Equipment = (typeof EQUIPMENT)[number]

/** How an exercise's sets are measured: weight × reps (most exercises) or a duration (e.g. Plank). */
export type Tracking = 'reps' | 'time'

/** An entry in the exercise library. */
export interface Exercise {
  id?: number
  name: string
  muscleGroup: MuscleGroup
  equipment: Equipment
  defaultRestSec: number
  /** 'time' = sets are a duration, no weight or reps (e.g. Plank). Missing = weight × reps. */
  tracking?: 'time'
  /** true for exercises the user added themselves (seed exercises are false). */
  isCustom: boolean
}

/**
 * A planned set in a template: target weight and reps, or a target duration for time
 * exercises (see Exercise.tracking). null = no target (left blank).
 */
export interface TemplateSet {
  weightKg: number | null
  reps: number | null
  /** Target duration in seconds, for time exercises. Only stored when set. */
  durationSec?: number
  /** true = a warm-up set (shown as "W", not counted in set numbers or workout stats). Missing = a working set. */
  warmup?: boolean
}

/** One exercise slot inside a workout template. `sets.length` is the number of sets. */
export interface WorkoutExercise {
  exerciseId: number
  sets: TemplateSet[]
  restSec: number
}

/** A reusable workout template, e.g. "Push". */
export interface Workout {
  id?: number
  name: string
  exercises: WorkoutExercise[]
  createdAt: number
  updatedAt: number
  /**
   * Position in the Workouts list (0 = top), set when the user drags templates around.
   * Missing until the first reorder (and on templates created after it): those follow
   * the ordered ones, oldest first. Not indexed, so no schema version was needed.
   */
  order?: number
}

/** A set inside a session. Values are null until typed; completedAt is null until the set is ticked. */
export interface SessionSet {
  /** The template's target for this set, shown as input placeholders. */
  target: TemplateSet
  weightKg: number | null
  reps: number | null
  /** Duration in seconds, for time exercises (instead of weight and reps). Only stored when typed. */
  durationSec?: number
  /** Reps in reserve: how many more reps were left in the tank (optional). */
  rir: number | null
  completedAt: number | null
  /** true = a warm-up set (see TemplateSet.warmup). Copied from the template, changeable during the workout. */
  warmup?: boolean
}

/** One exercise inside a session. A copy of the template row, so editing the template never changes it. */
export interface SessionExercise {
  exerciseId: number
  sets: SessionSet[]
  restSec: number
  /** A note written during this workout (only stored when it has text). */
  note?: string
}

/** The rest countdown running during a workout. */
export interface RestTimer {
  /** The exercise whose set started the rest. */
  exerciseId: number
  /** When the rest ends (epoch ms). The remaining time is always endsAt - now. */
  endsAt: number
  /** Full length in seconds, for the draining progress (grows/shrinks with ±30). */
  durationSec: number
}

/** A performed workout. Timestamps are epoch ms; finishedAt is null while in progress. */
export interface Session {
  id?: number
  workoutId: number | null
  /** Snapshot of the template name so history survives template edits/deletes. */
  workoutName: string
  /**
   * While in progress: the live workout, saved on every change (so it survives the app
   * being closed). After Finish: only what was actually done (completed sets).
   */
  exercises: SessionExercise[]
  /** The rest countdown, while one is running (null/missing = none). */
  rest?: RestTimer | null
  startedAt: number
  finishedAt: number | null
}

/** A single logged set within a session. */
export interface SetLog {
  id?: number
  sessionId: number
  exerciseId: number
  setIndex: number
  /** 0 for a time set (see durationSec). */
  weightKg: number
  /** 0 for a time set (see durationSec). */
  reps: number
  /** Duration in seconds; set only for time exercises (e.g. Plank). */
  durationSec?: number
  rir: number | null
  completedAt: number
  /** true = a warm-up set. Missing on sets logged before warm-ups existed (= working sets). */
  warmup?: boolean
}
