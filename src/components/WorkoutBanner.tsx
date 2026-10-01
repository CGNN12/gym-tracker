import { Check, ChevronRight, Clock, Stopwatch } from '@gravity-ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { getActiveSession } from '../db/sessions'
import type { RestTimer, Session } from '../db/types'
import { formatDuration, formatElapsed } from '../lib/format'
import { pressScale, spring } from '../lib/motion'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { useNow } from '../lib/useNow'
import { useWakeLock } from '../lib/useWakeLock'
import { isTabRoot } from '../navigation'

const LIVE_PATH = '/workouts/live'

/**
 * Space (rem) the banner needs above the tab bar. Tab pages read it through the CSS
 * variable --banner-space for their bottom padding, so the last row stays reachable.
 */
const BANNER_SPACE = '4.5rem'

/**
 * "Workout in progress" capsule, floating just above the tab bar on every tab page while
 * a workout runs: a pulsing green dot, the workout name and the elapsed time — or, during
 * a rest, the blue countdown. Tap it to go back to the workout.
 *
 * It's mounted for the whole app, so it also does the app-wide workout jobs:
 * - keeps the screen on for the whole workout (not only on the workout screen);
 * - when a rest ends while you're on another page, vibrates and flashes "Rest over".
 */
export function WorkoutBanner() {
  // undefined while loading or when no workout runs; re-runs when the session changes.
  const session = useLiveQuery(getActiveSession)
  const { pathname } = useLocation()
  const keyboardOpen = useKeyboardOpen()
  const onLivePage = pathname === LIVE_PATH

  const hasWorkout = session != null
  useWakeLock(hasWorkout)

  // The workout screen runs its own rest timer; elsewhere the banner watches it.
  const restOver = useRestEnd(onLivePage ? null : (session?.rest ?? null))

  // Like the tab bar: only on tab pages, and out of the way while typing.
  const shown = session != null && isTabRoot(pathname) && !keyboardOpen

  // Tell the tab pages to leave room for the banner (see AnimatedOutlet). Only switched
  // when a workout starts or ends — not when the banner hides on another page or for the
  // keyboard: changing a variable on <html> restyles the whole page and re-lays out the
  // page that's sliding away, which made the jump to the workout screen stutter.
  // (Pages below a tab don't use the variable, so leaving it set there is harmless.)
  useEffect(() => {
    if (!hasWorkout) return
    document.documentElement.style.setProperty('--banner-space', BANNER_SPACE)
    return () => {
      document.documentElement.style.removeProperty('--banner-space')
    }
  }, [hasWorkout])

  return (
    // Sits right above the floating tab bar (its ~4.3rem height + a gap), same side margins.
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem+5rem)] px-5">
      <AnimatePresence>
        {shown && <BannerCapsule key="banner" session={session} restOver={restOver} />}
      </AnimatePresence>
    </div>
  )
}

function BannerCapsule({ session, restOver }: { session: Session; restOver: boolean }) {
  const navigate = useNavigate()
  const now = useNow(250)
  // Kept a moment past its end, so the countdown hands over straight to "Rest over"
  // (the end timer and this clock don't tick at exactly the same instant).
  const rest = session.rest && session.rest.endsAt > now - 500 ? session.rest : null

  // What the right side shows; each change slides the old one up and the new one in.
  const status = restOver ? 'over' : rest ? 'rest' : 'clock'

  return (
    <motion.button
      type="button"
      onClick={() => navigate(LIVE_PATH)}
      // Rises from behind the tab bar, a beat after it.
      initial={{ y: 56, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1, transition: { ...spring.smooth, delay: 0.15 } }}
      exit={{ y: 56, opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      whileTap={{ scale: pressScale }}
      aria-label={`${session.workoutName} in progress. Open workout`}
      className="pointer-events-auto flex h-14 w-full items-center gap-3 rounded-full border border-white/10 bg-surface-secondary pr-3 pl-5 text-left shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
    >
      {/* Pulsing "live" dot (the pulse stops with the OS reduce-motion setting). */}
      <span aria-hidden className="relative flex size-2.5 shrink-0">
        <span className="absolute inset-0 rounded-full bg-accent opacity-75 motion-safe:animate-ping" />
        <span className="relative size-2.5 rounded-full bg-accent" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate leading-tight font-semibold">{session.workoutName}</span>
        <span className="block text-xs text-muted">In progress</span>
      </span>

      <span className="relative flex h-8 items-center overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={status}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={spring.snappy}
            className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold tabular-nums ${
              status === 'over'
                ? 'bg-accent text-accent-foreground'
                : status === 'rest'
                  ? 'bg-rest-soft text-rest-soft-foreground ring-1 ring-rest ring-inset'
                  : 'text-muted'
            }`}
          >
            {status === 'over' ? (
              <>
                <Check aria-hidden className="size-4" />
                Rest over
              </>
            ) : status === 'rest' ? (
              <>
                <Stopwatch aria-hidden className="size-4" />
                {formatDuration(Math.ceil(Math.max(0, rest!.endsAt - now) / 1000))}
              </>
            ) : (
              <>
                <Clock aria-hidden className="size-4" />
                {formatElapsed(now - session.startedAt)}
              </>
            )}
          </motion.span>
        </AnimatePresence>
      </span>

      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </motion.button>
  )
}

/**
 * Watches a running rest and, when it ends while the app is visible, vibrates and returns
 * true for a moment (for the "Rest over" flash). Pass null to stop watching.
 */
function useRestEnd(rest: RestTimer | null): boolean {
  const [over, setOver] = useState(false)
  const endsAt = rest?.endsAt

  useEffect(() => {
    if (endsAt == null || endsAt <= Date.now()) return
    const id = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      navigator.vibrate?.([200, 100, 200]) // same two pulses as on the workout screen
      setOver(true)
    }, endsAt - Date.now())
    return () => window.clearTimeout(id)
  }, [endsAt])

  useEffect(() => {
    if (!over) return
    const id = window.setTimeout(() => setOver(false), 1800)
    return () => window.clearTimeout(id)
  }, [over])

  return over
}
