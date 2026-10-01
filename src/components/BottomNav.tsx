import { motion } from 'motion/react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { pressScale, spring } from '../lib/motion'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { isTabRoot, TABS } from '../navigation'

/**
 * Floating, pill-shaped tab bar that hovers above the page content.
 *
 * The green highlight behind the active tab is a single shared element (`layoutId`),
 * so motion animates it sliding from the old tab to the new one.
 *
 * While the on-screen keyboard is open the bar slides away, so it doesn't sit on top
 * of the content the user is typing into. It also slides away on pages below a tab
 * (e.g. the workout editor), which have their own bottom action instead.
 */
export function BottomNav() {
  const keyboardOpen = useKeyboardOpen()
  const { pathname } = useLocation()
  const hidden = keyboardOpen || !isTabRoot(pathname)
  // The background blur is only on while the bar is visible and standing still: a blur
  // that moves has to be recomputed on every frame, which drops frames on phones (e.g.
  // while the bar slides away as the workout editor opens).
  const [moving, setMoving] = useState(true)

  return (
    // The full-width wrapper ignores taps (pointer-events-none) so content next to the
    // floating bar stays scrollable/tappable; only the bar itself receives taps.
    <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
      <motion.nav
        aria-label="Main"
        initial={{ y: 96, opacity: 0 }}
        animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ ...spring.smooth, delay: 0.1 }}
        onAnimationStart={() => setMoving(true)}
        onAnimationComplete={() => setMoving(false)}
        aria-hidden={hidden || undefined}
        inert={hidden}
        className={`pointer-events-auto grid grid-cols-4 gap-1 rounded-full border border-white/10 bg-surface/80 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] ${
          moving || hidden ? '' : 'backdrop-blur-xl'
        }`}
      >
        {TABS.map(({ path, label, Icon }) => (
          <NavLink key={path} to={path} className="rounded-full outline-none">
            {({ isActive }) => (
              <motion.span
                className="relative flex flex-col items-center gap-0.5 rounded-full py-2"
                whileTap={{ scale: pressScale }}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    className="absolute inset-0 rounded-full bg-accent-soft"
                    transition={spring.snappy}
                  />
                )}
                <Icon
                  aria-hidden
                  className={`relative size-5 transition-colors duration-200 ${
                    isActive ? 'text-accent-soft-foreground' : 'text-muted'
                  }`}
                />
                <span
                  className={`relative text-[11px] transition-colors duration-200 ${
                    isActive ? 'font-semibold text-foreground' : 'text-muted'
                  }`}
                >
                  {label}
                </span>
              </motion.span>
            )}
          </NavLink>
        ))}
      </motion.nav>
    </div>
  )
}
