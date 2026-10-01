import { ArrowUturnCcwLeft } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { pressScale, spring } from '../lib/motion'

/** How long (ms) Undo stays available. */
export const UNDO_MS = 5000

interface UndoToastProps {
  /** What was removed, e.g. "Bench Press"; null hides the toast. Changing it shows a fresh toast. */
  message: { id: number; text: string } | null
  onUndo: () => void
}

/**
 * "Bench Press removed · Undo" capsule, floating at the bottom for UNDO_MS. A thin line
 * along its bottom drains over that time, so it's clear how long Undo stays possible.
 * Render it inside the page's floating bottom slot (see LiveWorkoutPage).
 */
export function UndoToast({ message, onUndo }: UndoToastProps) {
  return (
    <AnimatePresence mode="popLayout">
      {message && (
        <motion.div
          key={message.id}
          // Glides along when the rest capsule below it appears, grows or leaves.
          layout="position"
          initial={{ y: 48, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 24, opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
          transition={spring.smooth}
          role="status"
          className="pointer-events-auto relative flex h-12 items-center gap-3 overflow-hidden rounded-full border border-white/10 bg-surface-secondary pr-2 pl-5 shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
        >
          <span className="min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">{message.text}</span> removed
          </span>
          <motion.button
            type="button"
            onClick={onUndo}
            whileTap={{ scale: pressScale }}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-accent-soft-foreground"
          >
            <ArrowUturnCcwLeft aria-hidden className="size-4" />
            Undo
          </motion.button>
          {/* Time left for Undo: a GPU-only scale animation, no re-render per frame. */}
          <motion.span
            aria-hidden
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: UNDO_MS / 1000, ease: 'linear' }}
            className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-white/30"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
