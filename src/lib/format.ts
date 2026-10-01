/** Formats a duration in seconds as m:ss, e.g. 90 → "1:30", 45 → "0:45". */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Formats elapsed time in ms as m:ss, or h:mm:ss from one hour on, e.g. "24:13", "1:05:09". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  if (h === 0) return formatDuration(total)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Formats a set as weight x reps, e.g. "30x12", "62.5x8". */
export function formatSet(weightKg: number, reps: number): string {
  return `${weightKg}x${reps}`
}
