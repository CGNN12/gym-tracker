import { Button } from '@heroui/react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { pressScale, spring } from '../lib/motion'

/**
 * The sheet is removed this long (ms) after it starts shrinking: the card is then on the
 * button, and the button takes over. (Waiting for the spring to fully settle would keep the
 * hidden button untappable for almost a second.)
 */
const SHRINK_MS = 450

// Radii set via style (not classes) so motion keeps the corners round while the size morphs.
// The buttons are 32px tall, so 16 makes them fully round (a circle or a pill).
const BUTTON_RADIUS = 16
const PANEL_RADIUS = 28

/**
 * Small round button that a MorphSheet grows out of (shared `layoutId`). Its sheet shrinks
 * back onto it when closed.
 */
export function MorphButton({
  layoutId,
  hidden,
  onPress,
  label,
  className,
  children,
}: {
  layoutId: string
  /** true while its sheet is open: the sheet is the button then. (Motion hides it too, but
   * shows it again when the page is re-measured, e.g. when the keyboard opens.) */
  hidden: boolean
  onPress: () => void
  /** The button's accessible name. */
  label: string
  /** Size and colors; it must be 32px tall (h-8). */
  className: string
  children: ReactNode
}) {
  return (
    // MorphSheet measures this wrapper to shrink back onto the button. (Not the button itself:
    // while the sheet is open, motion moves the hidden button onto the sheet.)
    <span data-morph-button={layoutId} style={hidden ? { visibility: 'hidden' } : undefined} className="shrink-0">
      <motion.button
        type="button"
        layoutId={layoutId}
        onClick={onPress}
        whileTap={{ scale: pressScale }}
        transition={spring.smooth}
        aria-label={label}
        style={{ borderRadius: BUTTON_RADIUS }}
        className={className}
      >
        {children}
      </motion.button>
    </span>
  )
}

interface MorphSheetProps {
  /** Same as the MorphButton it grows out of. */
  layoutId: string
  /** The dialog's accessible name. */
  label: string
  /** What the button shows (icon, text): kept undistorted and centered while the size morphs. */
  collapsed: ReactNode
  /** The button's look (background, text, ring), drawn over the card while it's small. Solid
   * backgrounds: the card under it is a different color than the button's own background. */
  collapsedClassName: string
  /** The card's thin ring, in the button's tone: it reads as the button, opened. */
  ringClassName: string
  /** Called as soon as closing starts (before the shrink). */
  onCloseStart?: () => void
  /** Called once the card is back on the button: remove the sheet then. */
  onClose: () => void
  /** The content, above the Done button. */
  children: ReactNode
}

/**
 * Floating card that grows out of a MorphButton, rendered into <body>. Wrap it in <AnimatePresence>.
 *
 * Opening: the button grows into the card (shared `layoutId`). On the way, the button's
 * look fades out and the content fades in, kept at its final size and centered (never
 * stretched): the growing card reveals it, like a window opening around it.
 * Closing (Done or a tap on the backdrop) is the same in reverse: the card itself (not the
 * button, which sits inside its exercise card and would pass behind the rows) shrinks onto
 * the button, taking its look on the way, while the content fades out inside it.
 * No drag to close; the backdrop is opaque, not blurred.
 */
export function MorphSheet({
  layoutId,
  label,
  collapsed,
  collapsedClassName,
  ringClassName,
  onCloseStart,
  onClose,
  children,
}: MorphSheetProps) {
  const reduceMotion = useReducedMotion()
  // 'open' (also while growing) or 'shrinking' back to the button.
  const [phase, setPhase] = useState<'open' | 'shrinking'>('open')
  // While shrinking: where the button is, and the content's width (kept, so the text doesn't reflow).
  const [shrinkTo, setShrinkTo] = useState<{ rect: DOMRect; contentWidth: number } | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  // The big soft shadow only once the card has grown: repainting it on every frame of the
  // grow/shrink drops frames on phones. Without motion there's no layout animation to wait for.
  const [settled, setSettled] = useState(reduceMotion ?? false)
  // The fade only on the way in: while shrinking, the shadow goes at once.
  const shadow = settled && !shrinkTo ? 'shadow-[0_16px_48px_rgba(0,0,0,0.8)] transition-shadow duration-200' : ''

  // A ref, so the page re-rendering meanwhile (e.g. a value being saved) doesn't restart the timer.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    if (phase !== 'shrinking') return
    const id = window.setTimeout(() => onCloseRef.current(), SHRINK_MS)
    return () => window.clearTimeout(id)
  }, [phase])

  function close() {
    if (phase === 'shrinking') return
    onCloseStart?.()
    const button = document.querySelector(`[data-morph-button="${layoutId}"]`)
    if (reduceMotion || !button) return onClose()
    setShrinkTo({ rect: button.getBoundingClientRect(), contentWidth: contentRef.current?.offsetWidth ?? 0 })
    setPhase('shrinking')
  }

  const shown = phase === 'open'

  return createPortal(
    // While shrinking it's only a button-sized card sitting on the button: taps already go to the page.
    <div
      role="dialog"
      aria-modal
      aria-label={label}
      className={`fixed inset-0 z-50 ${phase === 'shrinking' ? 'pointer-events-none' : ''}`}
    >
      <motion.button
        type="button"
        aria-label="Close"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'shrinking' ? 0 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        // Opaque (not blurred) backdrop: blurring the whole screen is expensive on phones.
        className="absolute inset-0 bg-backdrop"
      />
      {/* Floating card: off the screen edges, above the keyboard (the page shrinks while it's
          up, see index.html). layoutDependency: the morph only runs when opening/closing,
          so content changes (a field growing, a new value) or the keyboard sliding up move
          the card instantly. */}
      <motion.div
        layoutId={layoutId}
        layoutDependency={phase}
        transition={spring.smooth}
        onLayoutAnimationComplete={() => setSettled(true)}
        // Shrinking: the card is laid out exactly over the button, and motion glides it there.
        style={
          shrinkTo
            ? {
                borderRadius: BUTTON_RADIUS,
                top: shrinkTo.rect.top,
                left: shrinkTo.rect.left,
                width: shrinkTo.rect.width,
                height: shrinkTo.rect.height,
              }
            : { borderRadius: PANEL_RADIUS }
        }
        // flex + centered: the content stays in the middle of the card while it grows/shrinks.
        className={`absolute flex items-center justify-center overflow-hidden bg-overlay ring-1 ring-inset ${ringClassName} ${shadow} ${
          shrinkTo ? '' : 'inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]'
        }`}
      >
        {/* The button's look: fades into the card's while it grows, and back while it shrinks. */}
        <motion.div
          aria-hidden
          initial={{ opacity: reduceMotion ? 0 : 1 }}
          animate={{ opacity: shown ? 0 : 1 }}
          transition={{ duration: shown ? 0.2 : 0.3 }}
          className={`pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] ring-1 ring-inset ${collapsedClassName}`}
        >
          {/* `layout`: kept undistorted (and centered) while the card's size changes. */}
          <motion.span layout layoutDependency={phase} transition={spring.smooth} className="flex items-center gap-1.5">
            {collapsed}
          </motion.span>
        </motion.div>
        {/* `layout`: the content keeps its size (no stretching) and stays centered while the
            card around it grows or shrinks, clipped by it. */}
        <motion.div
          ref={contentRef}
          layout
          layoutDependency={phase}
          initial={{ opacity: 0 }}
          animate={{ opacity: shown ? 1 : 0 }}
          // Fades in while the card grows (a moment after the button's look starts fading out).
          transition={{ ...spring.smooth, opacity: shown ? { duration: 0.25, delay: 0.05 } : { duration: 0.2 } }}
          inert={!shown}
          style={shrinkTo ? { width: shrinkTo.contentWidth } : undefined}
          className={`relative flex shrink-0 flex-col gap-3 p-4 ${shrinkTo ? '' : 'w-full'}`}
        >
          {children}
          <Button fullWidth onPress={close}>
            Done
          </Button>
        </motion.div>
      </motion.div>
    </div>,
    document.body,
  )
}
