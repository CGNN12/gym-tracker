import { useEffect } from 'react'

/**
 * Keeps the screen on while the component is mounted (Screen Wake Lock API). The browser
 * drops the lock whenever the app goes to the background, so it's requested again each
 * time the app becomes visible. Unsupported browsers or a refused request are ignored:
 * the screen then simply follows the phone's normal timeout.
 */
export function useWakeLock(): void {
  useEffect(() => {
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
  }, [])
}
