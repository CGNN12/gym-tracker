import { Check, ChevronUp, Stopwatch } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import type { RestTimer } from '../db/types'
import { formatDuration } from '../lib/format'
import { pressScale, spring } from '../lib/motion'
import { useNow } from '../lib/useNow'

/** Seconds added/removed by the ± buttons. */
export const REST_STEP = 30

interface RestCapsuleProps {
  rest: RestTimer | null
  /** true for a moment after a rest ends: the capsule flashes green ("Rest over"). */
  restOver: boolean
  /** Name of the exercise whose set started the rest. */
  exerciseName: string | undefined
  /** Hidden while the keyboard is open (the header shows a small countdown instead). */
  hidden: boolean
  onAdjust: (deltaSec: number) => void
  onSkip: () => void
}

/**
 * The rest countdown, floating at the bottom of the workout screen. Collapsed it's a
 * capsule with the time and a draining blue fill; tap it to expand into a card with a big
 * timer, −30 / Skip / +30. When the rest ends it flashes green and slides away.
 *
 * It lives in a zero-height sticky slot at the end of the page, so it floats above the
 * content without taking up space (the page keeps enough bottom padding for it).
 */
export function RestCapsule({ rest, restOver, exerciseName, hidden, onAdjust, onSkip }: RestCapsuleProps) {
  const [expanded, setExpanded] = useState(false)
  // When the rest started. ±30 moves the end and the length together, so this only changes
  // when a new rest starts (another set completed).
  const startedAt = rest ? rest.endsAt - rest.durationSec * 1000 : null
  const [prevStartedAt, setPrevStartedAt] = useState(startedAt)
  // Each new rest (or the end of one) starts collapsed, out of the way of the sets.
  if (startedAt !== prevStartedAt) {
    setPrevStartedAt(startedAt)
    setExpanded(false)
  }

  const visible = (rest != null || restOver) && !hidden

  return (
    <div className="pointer-events-none sticky bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-10 h-0">
      <div className="absolute inset-x-0 bottom-0">
        <AnimatePresence>
          {visible && (
            <motion.div
              key="rest"
              initial={{ y: 96, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 96, opacity: 0, transition: { duration: 0.25 } }}
              transition={spring.smooth}
              className={`pointer-events-auto relative overflow-hidden rounded-[28px] border shadow-[0_12px_40px_rgba(0,0,0,0.7)] transition-colors duration-300 ${
                restOver ? 'border-transparent bg-accent text-accent-foreground' : 'border-rest bg-surface'
              }`}
            >
              {rest && !restOver ? (
                <>
                  {/* A new key for each new end time restarts the fill from the right place. */}
                  <DrainingFill key={rest.endsAt} rest={rest} />
                  <RunningHeader
                    rest={rest}
                    exerciseName={exerciseName}
                    expanded={expanded}
                    onToggle={() => setExpanded((e) => !e)}
                  />
                </>
              ) : (
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, transition: spring.bouncy }}
                  className="flex h-14 items-center justify-center gap-2 font-semibold"
                  role="status"
                >
                  <Check aria-hidden className="size-5" />
                  Rest over
                </motion.div>
              )}

              {/* The controls grow and shrink in height with the same spring both ways, so the
                  card opens and closes equally smoothly — also when the rest ends while open.
                  (While leaving, AnimatePresence keeps rendering them with their last props.) */}
              <AnimatePresence initial={false}>
                {expanded && rest && <Controls key="controls" rest={rest} onAdjust={onAdjust} onSkip={onSkip} />}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Time left as m:ss, refreshed 4× a second so the seconds flip on time. */
function useRestLabel(endsAt: number): string {
  const now = useNow(250)
  // Ceil: shows 1:30 for the whole first second and 0:01 until the very end.
  return formatDuration(Math.ceil(Math.max(0, endsAt - now) / 1000))
}

/** Background fill that drains from right to left: a GPU-only scale animation, no re-render per frame. */
function DrainingFill({ rest }: { rest: RestTimer }) {
  // Where the fill starts when this end time is first shown; from there it drains linearly.
  const [start] = useState(() => {
    const ms = Math.max(0, rest.endsAt - Date.now())
    return { fraction: Math.min(1, ms / (rest.durationSec * 1000)), seconds: ms / 1000 }
  })
  return (
    <motion.div
      aria-hidden
      initial={{ scaleX: start.fraction }}
      animate={{ scaleX: 0 }}
      transition={{ duration: start.seconds, ease: 'linear' }}
      className="absolute inset-0 origin-left bg-rest/25"
    />
  )
}

function RunningHeader({
  rest,
  exerciseName,
  expanded,
  onToggle,
}: {
  rest: RestTimer
  exerciseName: string | undefined
  expanded: boolean
  onToggle: () => void
}) {
  const label = useRestLabel(rest.endsAt)
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-label={`Rest ${label} left${exerciseName ? ` after ${exerciseName}` : ''}. ${expanded ? 'Collapse' : 'Show controls'}`}
      className="relative flex h-14 w-full items-center gap-2 px-5 text-left text-rest-soft-foreground"
    >
      <Stopwatch aria-hidden className="size-5 shrink-0" />
      {expanded ? (
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">Rest · {exerciseName}</span>
      ) : (
        <>
          <span className="text-xl font-bold tabular-nums">{label}</span>
          <span className="min-w-0 flex-1 truncate text-right text-sm">{exerciseName}</span>
        </>
      )}
      <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={spring.snappy} className="flex shrink-0">
        <ChevronUp aria-hidden className="size-4" />
      </motion.span>
    </button>
  )
}

function Controls({
  rest,
  onAdjust,
  onSkip,
}: {
  rest: RestTimer
  onAdjust: (deltaSec: number) => void
  onSkip: () => void
}) {
  const label = useRestLabel(rest.endsAt)
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: spring.smooth }}
      exit={{ height: 0, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.12 } } }}
      // Clip while the height animates.
      className="relative overflow-hidden"
    >
      <div className="flex flex-col items-center gap-4 px-5 pb-5">
        <div className="text-6xl font-bold text-rest-soft-foreground tabular-nums" aria-hidden>
          {label}
        </div>
        <div className="grid w-full grid-cols-3 gap-2">
          <ControlButton label={`Remove ${REST_STEP} seconds`} onPress={() => onAdjust(-REST_STEP)}>
            −{REST_STEP}
          </ControlButton>
          <ControlButton label="Skip rest" onPress={onSkip} strong>
            Skip
          </ControlButton>
          <ControlButton label={`Add ${REST_STEP} seconds`} onPress={() => onAdjust(REST_STEP)}>
            +{REST_STEP}
          </ControlButton>
        </div>
      </div>
    </motion.div>
  )
}

function ControlButton({
  label,
  onPress,
  strong = false,
  children,
}: {
  label: string
  onPress: () => void
  /** Solid blue (the main action). Otherwise blue outline on an opaque surface, so the text stays readable over the draining fill. */
  strong?: boolean
  children: ReactNode
}) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      aria-label={label}
      className={`h-12 rounded-full font-semibold tabular-nums ${
        strong ? 'bg-rest text-rest-foreground' : 'bg-surface text-rest-soft-foreground ring-1 ring-rest ring-inset'
      }`}
    >
      {children}
    </motion.button>
  )
}
