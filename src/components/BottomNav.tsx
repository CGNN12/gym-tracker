import { Gear, LayoutList, ListUl, Plus } from '@gravity-ui/icons'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useEffect, useState, type ComponentType, type PointerEvent, type SVGProps } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { pressScale, spring } from '../lib/motion'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { isTabRoot, NAV_TABS, NEW_EXERCISE } from '../navigation'

interface Action {
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  to: string
  state?: unknown
}

const SETTINGS = '/settings'
/** Shared by the Settings row's gear and the round button's gear. */
const GEAR_ID = 'nav-gear'

/** The + menu's options, top to bottom. */
const ACTIONS: Action[] = [
  { label: 'New workout', Icon: LayoutList, to: '/workouts/new' },
  { label: 'New exercise', Icon: ListUl, to: '/exercises', state: NEW_EXERCISE },
  { label: 'Settings', Icon: Gear, to: SETTINGS },
]

// The tab highlight: an exit to Settings fades; an exit to another tab is instant (the
// new tab's highlight slides over from here).
const indicator: Variants = {
  hidden: (toSettings: boolean) => ({ opacity: 0, transition: { duration: toSettings ? 0.2 : 0 } }),
  shown: { opacity: 1, transition: { duration: 0.2 } },
}

/** 'closing' = the card shrinking back onto the button (it's removed after CLOSE_MS). */
type MenuState = 'open' | 'closing' | null
const CLOSE_MS = 400

/**
 * Floating, pill-shaped tab bar that hovers above the page content, with a round + button
 * next to it that opens a small menu (new workout, new exercise, settings).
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
  const navigate = useNavigate()
  const hidden = keyboardOpen || !isTabRoot(pathname)
  // The background blur is only on while the bar is visible and standing still: a blur
  // that moves has to be recomputed on every frame, which drops frames on phones (e.g.
  // while the bar slides away as the workout editor opens).
  const [moving, setMoving] = useState(true)
  const [buttonMoving, setButtonMoving] = useState(true)
  const blur = (isMoving: boolean) => (isMoving || hidden ? '' : 'backdrop-blur-xl')

  const [menu, setMenu] = useState<MenuState>(null)
  const reduceMotion = useReducedMotion()
  const open = menu === 'open'
  // On Settings the round button shows a gear, with the + small and grey behind it.
  // Opening the menu there hides the gear and brings the + (as ×) back to the front.
  const onSettings = pathname === SETTINGS
  const gearShown = onSettings && !open
  // The page we came from (state adjusted during render, React's "previous value" pattern):
  // the tab highlight fades in only when coming back from Settings.
  const [path, setPath] = useState({ current: pathname, previous: pathname })
  if (path.current !== pathname) setPath({ current: pathname, previous: path.current })
  const fromSettings = path.previous === SETTINGS

  function close() {
    if (menu !== 'open') return
    setMenu(reduceMotion ? null : 'closing')
  }

  // The + button reacts as the finger touches down, not when it lifts: it feels
  // quicker, and phones with an adaptive refresh rate are still at their touch-boosted rate
  // (e.g. 120 Hz) then, so the animation starts smooth. Keyboard presses still come as clicks.
  function onPress(e: PointerEvent, action: () => void) {
    if (e.button === 0) action()
  }
  const toggle = () => (open ? close() : setMenu('open'))

  useEffect(() => {
    if (menu !== 'closing') return
    const id = window.setTimeout(() => setMenu(null), CLOSE_MS)
    return () => window.clearTimeout(id)
  }, [menu])

  function choose(action: Action) {
    close()
    // Already there (e.g. New exercise on Exercises): no duplicate history entry for Back to step through.
    navigate(action.to, { state: action.state, replace: pathname === action.to })
  }

  return (
    <>
      {/* Opaque (not blurred) backdrop: blurring the whole screen is expensive on phones. */}
      <AnimatePresence>
        {open && !hidden && (
          <motion.button
            key="backdrop"
            type="button"
            aria-label="Close menu"
            // On release (unlike the + button): closing on touch-down would remove the backdrop
            // before the finger lifts, and the tap would land on the page underneath.
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-backdrop"
          />
        )}
      </AnimatePresence>

      {/* The full-width wrapper ignores taps (pointer-events-none) so content next to the
          floating bar stays scrollable/tappable; only the bar and the button receive taps. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-2 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <motion.nav
          aria-label="Main"
          initial={{ y: 96, opacity: 0 }}
          animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ ...spring.smooth, delay: 0.1 }}
          onAnimationStart={() => setMoving(true)}
          onAnimationComplete={() => setMoving(false)}
          aria-hidden={hidden || undefined}
          inert={hidden}
          className={`pointer-events-auto grid flex-1 grid-cols-3 gap-1 rounded-full border border-white/10 bg-surface/80 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] ${blur(moving)}`}
        >
          {NAV_TABS.map(({ path, label, Icon }) => (
            <NavLink key={path} to={path} className="rounded-full outline-none">
              {({ isActive }) => (
                <motion.span
                  className="relative flex flex-col items-center gap-0.5 rounded-full py-2"
                  whileTap={{ scale: pressScale }}
                >
                  {/* Fades out on Settings (no tab selected there) and back in when leaving it;
                      between tabs it slides (shared `layoutId`) instead. */}
                  <AnimatePresence custom={onSettings}>
                    {isActive && (
                      <motion.span
                        layoutId="bottom-nav-indicator"
                        layoutCrossfade={false}
                        variants={indicator}
                        initial={fromSettings ? 'hidden' : false}
                        animate="shown"
                        exit="hidden"
                        className="absolute inset-0 rounded-full bg-accent-soft"
                        transition={spring.snappy}
                      />
                    )}
                  </AnimatePresence>
                  <Icon
                    aria-hidden
                    className={`relative size-5 transition-colors duration-200 ${
                      isActive ? 'text-accent-soft-foreground' : 'text-muted'
                    }`}
                  />
                  <span
                    className={`relative text-[11px] leading-4 transition-colors duration-200 ${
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

        {/* The + button and its menu. z-50: above the backdrop. Slides in a beat after the capsule. */}
        <motion.div
          initial={{ y: 96, opacity: 0 }}
          animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ ...spring.smooth, delay: 0.16 }}
          onAnimationStart={() => setButtonMoving(true)}
          onAnimationComplete={() => setButtonMoving(false)}
          aria-hidden={hidden || undefined}
          inert={hidden}
          className="relative z-50 size-[4.25rem] shrink-0"
        >
          <CardMenu menu={hidden ? null : menu} onSettings={onSettings} onChoose={choose} />
          <motion.button
            type="button"
            onPointerDown={(e) => onPress(e, toggle)}
            onClick={(e) => e.detail === 0 && toggle()}
            whileTap={{ scale: pressScale }}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            // While the menu is open the button sits over the fading backdrop: an opaque
            // background instead of the blur, which would be recomputed on every frame of the fade.
            className={`pointer-events-auto relative flex size-full items-center justify-center rounded-full border border-white/10 text-foreground shadow-[0_12px_40px_rgba(0,0,0,0.7)] ${
              menu ? 'bg-surface' : `bg-surface/80 ${blur(buttonMoving)}`
            }`}
          >
            {/* + turns 45° into ×, with a small "breath" in scale (two different keyframe
                lists, so motion replays it both ways). Behind the gear it shrinks into the
                bottom-right corner and turns grey. */}
            <motion.span
              animate={
                gearShown
                  ? { rotate: 0, scale: 0.55, x: 14, y: 14, opacity: 0.6 }
                  : open
                    ? { rotate: 45, scale: [1, 1.15, 1], x: 0, y: 0, opacity: 1 }
                    : { rotate: 0, scale: [1, 1.1, 1], x: 0, y: 0, opacity: 1 }
              }
              transition={{ default: spring.snappy, scale: gearShown ? spring.snappy : { duration: 0.3 } }}
              className={`absolute flex transition-colors duration-200 ${gearShown ? 'text-muted' : ''}`}
            >
              <Plus aria-hidden className="size-6" />
            </motion.span>
            {/* The gear (on top of the +). Chosen from the menu it flies in from the Settings
                row's icon (shared `layoutId`); otherwise (e.g. Back) it grows in place. */}
            <AnimatePresence>
              {onSettings && (
                <motion.span
                  key="gear"
                  layoutId={GEAR_ID}
                  initial={menu ? false : { scale: 0.5, opacity: 0 }}
                  animate={gearShown ? { scale: 1, opacity: 1 } : { scale: 0.5, opacity: 0 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={spring.snappy}
                  className="absolute flex"
                >
                  <Gear aria-hidden className="size-6" />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </motion.div>
      </div>
    </>
  )
}

/**
 * An option's icon and label. Off Settings, the Settings row's gear shares a `layoutId`
 * with the round button's gear, so choosing it flies the gear into the button. The new
 * `key` on Settings unmounts the shared one in the same render the button's gear mounts.
 */
function MenuRow({ action: { label, Icon, to }, onSettings }: { action: Action; onSettings: boolean }) {
  const shared = to === SETTINGS && !onSettings
  return (
    <>
      <motion.span key={shared ? 'shared' : 'plain'} layoutId={shared ? GEAR_ID : undefined} className="flex">
        <Icon aria-hidden className="size-5 text-muted" />
      </motion.span>
      <span className="font-medium">{label}</span>
    </>
  )
}

// The menu: the button grows up into a card (shared `layoutId`, like MorphSheet).

const CARD_ID = 'nav-menu-card'
const SEED_RADIUS = 34
const CARD_RADIUS = 24

// Rows rise in from the bottom (the one nearest the button first) and leave top first.
const cardRows: Variants = {
  hidden: { transition: { staggerChildren: 0.03 } },
  shown: { transition: { staggerChildren: 0.05, staggerDirection: -1, delayChildren: 0.05 } },
}
const cardRow: Variants = {
  hidden: { opacity: 0, y: 8, transition: { duration: 0.12 } },
  shown: { opacity: 1, y: 0, transition: spring.snappy },
}

interface CardMenuProps {
  menu: MenuState
  onSettings: boolean
  onChoose: (a: Action) => void
}

function CardMenu({ menu, onSettings, onChoose }: CardMenuProps) {
  return (
    <>
      {/* The seed: an invisible, button-sized shape under the button that the card grows out of. */}
      <motion.span
        aria-hidden
        layoutId={CARD_ID}
        style={{ borderRadius: SEED_RADIUS, visibility: 'hidden' }}
        className="absolute inset-0"
      />
      {menu && <MenuCard closing={menu === 'closing'} onSettings={onSettings} onChoose={onChoose} />}
    </>
  )
}

function MenuCard({ closing, onSettings, onChoose }: Omit<CardMenuProps, 'menu'> & { closing: boolean }) {
  // The big soft shadow only once the card stands still: repainting it on every frame of
  // the grow/shrink drops frames on phones. Without motion there's no layout animation to wait for.
  const reduceMotion = useReducedMotion()
  const [settled, setSettled] = useState(reduceMotion ?? false)
  // The fade only on the way in: while closing, the shadow goes at once.
  const shadow = settled && !closing ? 'shadow-[0_16px_48px_rgba(0,0,0,0.8)] transition-shadow duration-200' : ''

  return (
    <motion.div
      layoutId={CARD_ID}
      layoutDependency={closing}
      transition={spring.smooth}
      onLayoutAnimationComplete={() => setSettled(true)}
      // Closing: laid out back over the button, and motion glides it there.
      style={{ borderRadius: closing ? SEED_RADIUS : CARD_RADIUS }}
      // ring (not border): drawn inside the card, so motion doesn't have to scale a border.
      className={`pointer-events-auto absolute right-0 overflow-hidden bg-overlay ring-1 ring-white/10 ring-inset ${shadow} ${
        closing ? 'bottom-0 size-full' : 'bottom-[calc(100%+0.5rem)] w-max'
      }`}
    >
      {/* `layout`: kept at its size (not stretched) while the card around it grows/shrinks. */}
      <motion.ul
        layout
        layoutDependency={closing}
        variants={cardRows}
        initial="hidden"
        animate={closing ? 'hidden' : 'shown'}
        className="flex w-max flex-col p-1.5"
      >
        {ACTIONS.map((action) => (
          <motion.li key={action.label} variants={cardRow}>
            <button
              type="button"
              onClick={() => onChoose(action)}
              disabled={closing}
              className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 pr-5 text-left active:bg-white/10"
            >
              <MenuRow action={action} onSettings={onSettings} />
            </button>
          </motion.li>
        ))}
      </motion.ul>
    </motion.div>
  )
}
