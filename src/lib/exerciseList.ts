import { useEffect, useState } from 'react'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../db/types'

/**
 * Shared search/filter logic for the exercise library list and the exercise picker
 * in the workout editor.
 */

export type MuscleFilter = 'All' | MuscleGroup
export const MUSCLE_FILTERS: readonly MuscleFilter[] = ['All', ...MUSCLE_GROUPS]

/** Rows rendered on the first frame; the rest are added once the page/sheet transition is done. */
export const FIRST_PAINT_ROWS = 12
/** Roughly the page-transition length (ms). */
export const WARMUP_MS = 350

export interface ExerciseSection {
  group: MuscleGroup
  items: Exercise[]
}

/**
 * Filters by muscle group and search text (name or equipment), then groups the matches
 * by muscle (in MUSCLE_GROUPS order). With `limit`, only the first `limit` rows in display
 * order are kept (used before warm-up). `total` always counts every match.
 */
export function groupExercises(
  exercises: Exercise[],
  query: string,
  filter: MuscleFilter,
  limit = Infinity,
): { sections: ExerciseSection[]; total: number } {
  const q = query.trim().toLowerCase()
  const matches = exercises.filter(
    (e) =>
      (filter === 'All' || e.muscleGroup === filter) &&
      (!q || e.name.toLowerCase().includes(q) || e.equipment.toLowerCase().includes(q)),
  )
  const ordered = MUSCLE_GROUPS.flatMap((group) => matches.filter((e) => e.muscleGroup === group))
  const visible = ordered.slice(0, limit)
  const sections = MUSCLE_GROUPS.map((group) => ({
    group,
    items: visible.filter((e) => e.muscleGroup === group),
  })).filter((s) => s.items.length > 0)
  return { sections, total: matches.length }
}

/**
 * false for the first WARMUP_MS after mount, then true. Mounting ~100 rows while a page
 * or sheet is sliding in drops frames on phones, so lists render only the rows above the
 * fold until this flips.
 */
export function useWarmUp(): boolean {
  const [warm, setWarm] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setWarm(true), WARMUP_MS)
    return () => clearTimeout(id)
  }, [])
  return warm
}
