import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useState } from 'react'
import { useLocation, useOutlet } from 'react-router'
import { spring } from '../lib/motion'
import { isKeepView, isTabRoot, pathDepth, tabIndexOf } from '../navigation'

/** How far (px) pages travel horizontally per unit of `direction`. Small = subtle and fast-feeling. */
const OFFSET = 48

// `direction` is passed through AnimatePresence's `custom` prop:
// ±1 = moving to a tab on the right/left (48px), ±2 = going into / back out of a page
// below a tab, e.g. /workouts → /workouts/3 (96px, a clearer "push" feel), 0 = no move.
const pageVariants: Variants = {
  enter: (direction: number) => ({ x: direction * OFFSET, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: spring.smooth },
  exit: (direction: number) => ({ x: direction * -OFFSET, opacity: 0, transition: { duration: 0.15 } }),
}

/**
 * Drop-in replacement for react-router's <Outlet /> that animates between routes.
 *
 * Both the leaving and the entering page are absolutely positioned on top of each
 * other, so they can animate at the same time, and each keeps its own scroll position.
 */
export function AnimatedOutlet() {
  const { pathname, state } = useLocation()

  // "Storing information from previous renders" pattern (react.dev): when the path
  // changes, remember the direction of travel for this transition.
  const [prevPath, setPrevPath] = useState(pathname)
  const [direction, setDirection] = useState(0)
  // Identifies the page on screen. Usually the pathname, but a navigation with
  // `state: KEEP_VIEW` only updates the URL and keeps the current page mounted
  // (e.g. /workouts/new → /workouts/5 right after a new template is first saved).
  const [pageKey, setPageKey] = useState(pathname)
  if (pathname !== prevPath) {
    setPrevPath(pathname)
    if (!isKeepView(state)) {
      // Going into a page below a tab (or back out) always "pushes", even across tabs
      // (e.g. Exercises → the workout screen from the in-progress banner); otherwise
      // the tabs' order decides.
      const depthMove = Math.sign(pathDepth(pathname) - pathDepth(prevPath))
      setDirection(depthMove !== 0 ? 2 * depthMove : Math.sign(tabIndexOf(pathname) - tabIndexOf(prevPath)))
      setPageKey(pathname)
    }
  }

  return (
    <AnimatePresence initial={false} custom={direction}>
      <motion.div
        key={pageKey}
        custom={direction}
        variants={pageVariants}
        initial="enter"
        animate="center"
        exit="exit"
        // Tab pages leave room at the bottom for the floating tab bar (and the in-progress
        // banner during a workout, via --banner-space set by WorkoutBanner). Pages below a tab
        // (e.g. the workout editor) hide the tab bar and end with their own sticky bottom
        // bar, which handles the safe area itself, so they get no bottom padding.
        className={`absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-[max(1.5rem,env(safe-area-inset-top))] ${
          isTabRoot(pathname) ? 'pb-[calc(env(safe-area-inset-bottom)+7.5rem+var(--banner-space,0rem))]' : ''
        }`}
      >
        <FrozenOutlet />
      </motion.div>
    </AnimatePresence>
  )
}

/**
 * While a page is animating out, the URL has already changed. Without this, the
 * leaving page would re-render with the *new* route's content. Capturing the outlet
 * once (useState initializer) freezes each page to the route it was created for.
 */
function FrozenOutlet() {
  const outlet = useOutlet()
  const [frozen] = useState(outlet)
  return frozen
}
