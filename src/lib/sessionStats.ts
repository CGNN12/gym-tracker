import type { Session, SessionSet } from '../db/types'

/** Weight × reps of one set (0 for a set without both). */
export const setVolume = (s: SessionSet) => (s.weightKg ?? 0) * (s.reps ?? 0)

/** The heaviest set; on equal weight, the one with more reps. */
export function bestSet(sets: SessionSet[]): SessionSet | undefined {
  return sets.reduce<SessionSet | undefined>((best, s) => {
    if (!best) return s
    const w = s.weightKg ?? 0
    const bw = best.weightKg ?? 0
    return w > bw || (w === bw && (s.reps ?? 0) > (best.reps ?? 0)) ? s : best
  }, undefined)
}

/**
 * Totals of a finished workout. A finished session only keeps its completed sets (see
 * finishSession), so these are what was actually done.
 */
export function sessionTotals(session: Session) {
  const sets = session.exercises.flatMap((e) => e.sets)
  return {
    durationMs: (session.finishedAt ?? session.startedAt) - session.startedAt,
    sets: sets.length,
    volume: sets.reduce((sum, s) => sum + setVolume(s), 0),
  }
}
