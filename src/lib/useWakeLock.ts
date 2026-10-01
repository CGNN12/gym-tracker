import { useEffect } from 'react'

/**
 * Keeps the screen on while `enabled` (Screen Wake Lock API). The browser drops the lock
 * whenever the app goes to the background, so it's requested again each time the app
 * becomes visible. Only works on HTTPS (or localhost). Unsupported browsers or a refused
 * request are ignored: the screen then simply follows the phone's normal timeout.
 */
export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    let lock: WakeLockSentinel | null = null
    let stopped = false

    async function request() {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) next.release()
        else lock = next
      } catch {
        // e.g. battery saver on: not an error worth showing
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') request()
    }

    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release()
    }
  }, [enabled])
}
