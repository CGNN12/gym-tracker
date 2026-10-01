import type { Session, SessionSet } from '../db/types'

/**
 * Workout stats (set counts, volume, best set) only count working sets: warm-ups are
 * listed, but they'd inflate the numbers.
 */
export const workingSets = (sets: SessionSet[]) => sets.filter((s) => !s.warmup)

/** true for a set of a time exercise (e.g. Plank): it has a duration instead of weight × reps. */
export const isTimeSet = (s: { durationSec?: number }) => s.durationSec != null

/** Weight × reps of one set (0 for a set without both, e.g. a time set). */
export const setVolume = (s: SessionSet) => (s.weightKg ?? 0) * (s.reps ?? 0)

/** Total duration of a list of sets, in seconds (0 for sets without one). */
export const totalDuration = (sets: SessionSet[]) => sets.reduce((sum, s) => sum + (s.durationSec ?? 0), 0)

/**
 * The heaviest working set; on equal weight, the one with more reps. For a time exercise:
 * the longest one.
 */
export function bestSet(sets: SessionSet[]): SessionSet | undefined {
  return workingSets(sets).reduce<SessionSet | undefined>((best, s) => {
    if (!best) return s
    if (isTimeSet(s) || isTimeSet(best)) return (s.durationSec ?? 0) > (best.durationSec ?? 0) ? s : best
    const w = s.weightKg ?? 0
    const bw = best.weightKg ?? 0
    return w > bw || (w === bw && (s.reps ?? 0) > (best.reps ?? 0)) ? s : best
  }, undefined)
}

/**
 * Totals of a finished workout (working sets only). A finished session only keeps its
 * completed sets (see finishSession), so these are what was actually done.
 */
export function sessionTotals(session: Session) {
  const sets = workingSets(session.exercises.flatMap((e) => e.sets))
  return {
    durationMs: (session.finishedAt ?? session.startedAt) - session.startedAt,
    sets: sets.length,
    volume: sets.reduce((sum, s) => sum + setVolume(s), 0),
  }
}
