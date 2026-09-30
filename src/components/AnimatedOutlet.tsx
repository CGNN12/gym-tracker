import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useState } from 'react'
import { useLocation, useOutlet } from 'react-router'
import { spring } from '../lib/motion'
import { tabIndexOf } from '../navigation'

/** How far (px) pages travel horizontally while switching tabs. Small = subtle and fast-feeling. */
const OFFSET = 48

// `direction` is passed through AnimatePresence's `custom` prop:
// +1 = moving to a tab on the right, -1 = to the left, 0 = no tab change.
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
  const { pathname } = useLocation()

  // "Storing information from previous renders" pattern (react.dev): when the path
  // changes, remember the direction of travel for this transition.
  const [prevPath, setPrevPath] = useState(pathname)
  const [direction, setDirection] = useState(0)
  if (pathname !== prevPath) {
    setPrevPath(pathname)
    setDirection(Math.sign(tabIndexOf(pathname) - tabIndexOf(prevPath)))
  }

  return (
    <AnimatePresence initial={false} custom={direction}>
      <motion.div
        key={pathname}
        custom={direction}
        variants={pageVariants}
        initial="enter"
        animate="center"
        exit="exit"
        className="absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[calc(env(safe-area-inset-bottom)+7.5rem)]"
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
