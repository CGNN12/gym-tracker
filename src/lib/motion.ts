import type { Transition, Variants } from 'motion/react'

/**
 * Shared motion tokens. Every animated component should pull its timing from here
 * so the whole app moves with one consistent "feel".
 */
export const spring = {
  /** Default UI spring: quick, lightly damped. Buttons, chips, small layout shifts. */
  snappy: { type: 'spring', stiffness: 500, damping: 34, mass: 0.8 },
  /** Softer spring for larger surfaces: pages, sheets, cards. */
  smooth: { type: 'spring', stiffness: 260, damping: 30 },
  /** Playful overshoot for celebratory moments (set completed, PR hit). */
  bouncy: { type: 'spring', stiffness: 420, damping: 18 },
} satisfies Record<string, Transition>

/** Fade + rise, used for content entering the screen. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: spring.smooth },
}

/** Parent variant that staggers its children's `fadeUp`. */
export const stagger = (staggerChildren = 0.05, delayChildren = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren, delayChildren } },
})

/** Scale applied while a pressable element is held down. */
export const pressScale = 0.96
