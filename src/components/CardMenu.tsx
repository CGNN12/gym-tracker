import { motion, type Variants } from 'motion/react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { spring } from '../lib/motion'
import { ConfirmDeleteButton } from './ConfirmDeleteButton'

/** Space (px) between the lifted card and the Delete button, and the button's height. */
const MENU_GAP = 12
const MENU_ACTION_HEIGHT = 48
/** Minimum distance (px) kept from the top/bottom screen edges. */
const MENU_EDGE = 24

interface CardMenuProps {
  /** Where the long-pressed card was on screen. */
  rect: DOMRect
  /** For screen readers, e.g. "Push options". */
  label: string
  onClose: () => void
  onDelete: () => void
  /** The card's content, drawn again inside the lifted copy. */
  children: ReactNode
}

/**
 * How the menu leaves. Normally the lifted copy settles back onto the card and fades.
 * With `<AnimatePresence custom={true}>` it just vanishes quickly instead: used when the
 * long press turns into a drag, because the real card is then already moving under the
 * finger and a copy gliding back would show the card twice.
 */
const exitVariants = {
  backdrop: {
    exit: (fast?: boolean) => ({ opacity: 0, transition: { duration: fast ? 0.1 : 0.2 } }),
  },
  card: {
    exit: (fast?: boolean) =>
      fast
        ? { opacity: 0, transition: { duration: 0.08 } }
        : { y: 0, scale: 1, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.15, delay: 0.1 } } },
  },
} satisfies Record<string, Variants>

/**
 * Long-press menu: the screen dims, a copy of the card lifts from exactly where the card
 * was, and a two-tap Delete slides in below it. Tapping outside closes it. Rendered into
 * <body> (portal) so it sits above everything, including the tab bar. Wrap it in
 * <AnimatePresence> so it can animate out. Used by the Workouts and History lists.
 */
export function CardMenu({ rect, label, onClose, onDelete, children }: CardMenuProps) {
  // If the card is near the bottom, move it up just enough for the Delete button to fit.
  const maxTop = window.innerHeight - rect.height - MENU_GAP - MENU_ACTION_HEIGHT - MENU_EDGE
  const lift = Math.max(MENU_EDGE, Math.min(rect.top, maxTop)) - rect.top

  return createPortal(
    <div role="dialog" aria-modal aria-label={label} className="fixed inset-0 z-50">
      <motion.button
        type="button"
        aria-label="Close"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        variants={exitVariants.backdrop}
        exit="exit"
        transition={{ duration: 0.2 }}
        // Opaque (not blurred) backdrop: blurring the whole screen is expensive on phones.
        className="absolute inset-0 bg-backdrop"
      />
      <motion.div
        style={{ top: rect.top, left: rect.left, width: rect.width }}
        initial={{ y: 0, scale: 1 }}
        animate={{ y: lift, scale: 1.03, transition: spring.smooth }}
        variants={exitVariants.card}
        exit="exit"
        className="absolute"
      >
        <div className="relative">
          {/* The big soft shadow on its own layer behind the card, faded in once the lift is
              done (visually, before the spring fully settles): repainting it on every frame of
              the lift drops frames on phones, an opacity fade doesn't. Goes at once on exit. */}
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.25 } }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            className="pointer-events-none absolute inset-0 rounded-3xl shadow-[0_16px_48px_rgba(0,0,0,0.8)]"
          />
          <div className="relative rounded-3xl border border-white/10 bg-surface-secondary">{children}</div>
        </div>
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { ...spring.snappy, delay: 0.06 } }}
          exit={{ opacity: 0, y: -12, scale: 0.95, transition: { duration: 0.12 } }}
          style={{ marginTop: MENU_GAP }}
        >
          <ConfirmDeleteButton onConfirm={onDelete} size="lg" className="w-full" />
        </motion.div>
      </motion.div>
    </div>,
    document.body,
  )
}
