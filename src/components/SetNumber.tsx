import { AnimatePresence, motion } from 'motion/react'
import type { SetLabel } from '../lib/setNumbers'
import { spring } from '../lib/motion'

interface SetNumberProps {
  label: SetLabel
  /** Completed (on the workout screen): a working set's number turns green. */
  done?: boolean
  onToggle: () => void
}

/**
 * The SET column of a set row: its number, or an amber "W" for a warm-up. Tap it to turn
 * the set into a warm-up or back. The label rolls to its new value, so the numbers below
 * visibly shift when a set changes kind (1 2 3 4 → 1 W 2 3).
 */
export function SetNumber({ label, done = false, onToggle }: SetNumberProps) {
  const warmup = label === 'W'
  return (
    <button
      type="button"
      onClick={() => {
        navigator.vibrate?.(10) // a short tick, where supported
        onToggle()
      }}
      aria-label={warmup ? 'Warm-up set. Tap to make it a working set' : `Set ${label}. Tap to make it a warm-up`}
      // A comfortable tap target, though the column itself is narrow.
      className="relative -mx-1 flex h-10 items-center justify-center overflow-hidden rounded-xl font-semibold tabular-nums transition-transform duration-150 active:scale-90"
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={label}
          // Rolls in from below and out above; the W also pops a little.
          initial={{ y: 18, opacity: 0, scale: warmup ? 0.6 : 1 }}
          animate={{ y: 0, opacity: 1, scale: 1, transition: warmup ? spring.bouncy : spring.snappy }}
          exit={{ y: -18, opacity: 0, transition: { duration: 0.15 } }}
          className={`block ${warmup ? 'text-warning-soft-foreground' : done ? 'text-accent-soft-foreground' : ''}`}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
