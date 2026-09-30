import { motion } from 'motion/react'
import { NavLink } from 'react-router'
import { pressScale, spring } from '../lib/motion'
import { TABS } from '../navigation'

/**
 * Fixed bottom tab bar. The green pill behind the active icon is a single shared
 * element (`layoutId`), so motion animates it sliding from the old tab to the new one.
 */
export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="grid grid-cols-4 border-t border-separator bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg"
    >
      {TABS.map(({ path, label, Icon }) => (
        <NavLink key={path} to={path} className="flex justify-center py-2 outline-none">
          {({ isActive }) => (
            <motion.span
              className="flex flex-col items-center gap-1"
              whileTap={{ scale: pressScale }}
            >
              <span className="relative flex h-8 w-16 items-center justify-center">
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
              </span>
              <span
                className={`text-xs transition-colors duration-200 ${
                  isActive ? 'font-semibold text-foreground' : 'text-muted'
                }`}
              >
                {label}
              </span>
            </motion.span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
