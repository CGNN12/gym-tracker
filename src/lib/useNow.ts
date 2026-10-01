import { useEffect, useState } from 'react'

/**
 * The current time (epoch ms), refreshed every `intervalMs`. For live clocks: compute
 * the displayed value from a stored timestamp (e.g. `now - startedAt`), never by counting
 * ticks — phones slow down timers in the background, so counted ticks drift.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    // Coming back to the app: refresh at once instead of waiting for the next tick.
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return now
}
