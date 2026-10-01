import { motion, useAnimate, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef } from 'react'
import { pressScale } from '../lib/motion'

interface FinishButtonProps {
  /** Completed sets / all sets, 0–1. */
  progress: number
  /** For screen readers, e.g. "5 of 12 sets done". */
  progressLabel: string
  onPress: () => void
}

/**
 * "Filling capsule": a green-outlined Finish button that fills with green from left to
 * right as sets are completed, so it doubles as the workout's progress bar. When every
 * set is done it's fully green and gives a small bounce.
 *
 * Two layers with the same label: below, green text on black; on top, black text on
 * solid green, clipped to the progress. Where the fill has reached, the label is black
 * on green (9.2:1), elsewhere green on black — readable at every point of the fill.
 */
export function FinishButton({ progress, progressLabel, onPress }: FinishButtonProps) {
  // A spring follows the progress, so every completed set visibly "pours" into the button.
  const fill = useSpring(progress, { stiffness: 260, damping: 30 })
  useEffect(() => fill.set(progress), [fill, progress])
  const clipPath = useTransform(fill, (v) => `inset(0 ${(1 - v) * 100}% 0 0)`)

  // Bounce once when the last set gets completed (not when the page opens already full).
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const full = progress >= 1
  const wasFull = useRef(full)
  useEffect(() => {
    if (full && !wasFull.current) {
      animate(scope.current, { scale: [1, 1.14, 0.97, 1] }, { duration: 0.5, ease: 'easeOut', delay: 0.15 })
    }
    wasFull.current = full
  }, [full, animate, scope])

  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      aria-label={`Finish workout, ${progressLabel}`}
      className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <span
        ref={scope}
        className={`relative flex h-10 items-center overflow-hidden rounded-full px-5 font-semibold ring-1 ring-accent ring-inset transition-shadow duration-300 ${
          full ? 'shadow-[0_0_24px_rgba(34,197,94,0.45)]' : ''
        }`}
      >
        <span className="text-accent-soft-foreground">Finish</span>
        <motion.span
          aria-hidden
          style={{ clipPath }}
          className="absolute inset-0 flex items-center justify-center bg-accent text-accent-foreground"
        >
          Finish
        </motion.span>
      </span>
    </motion.button>
  )
}
