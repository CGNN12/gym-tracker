/** What a set row shows in its SET column: "W" for a warm-up, 1, 2, 3… for working sets. */
export type SetLabel = number | 'W'

/** "Set 2" or "Warm-up set", for screen-reader labels. */
export const setName = (label: SetLabel) => (label === 'W' ? 'Warm-up set' : `Set ${label}`)

/** Labels for a list of sets: warm-ups are "W" and don't count, e.g. [W, 1, 2, 3]. */
export function setLabels(sets: readonly { warmup?: boolean }[]): SetLabel[] {
  let n = 0
  return sets.map((s) => (s.warmup ? 'W' : ++n))
}

/**
 * Pairs each set with last time's matching set: warm-ups with warm-ups and working sets
 * with working sets, each in order. So working set 2 always shows last time's working
 * set 2, however many warm-ups there are before it.
 */
export function matchPrevious<T extends { warmup?: boolean }>(
  sets: readonly { warmup?: boolean }[],
  previous: readonly T[],
): (T | undefined)[] {
  const warmups = previous.filter((p) => p.warmup)
  const working = previous.filter((p) => !p.warmup)
  let w = 0
  let n = 0
  return sets.map((s) => (s.warmup ? warmups[w++] : working[n++]))
}
