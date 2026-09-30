import { ChevronRight, LayoutList, Plus } from '@gravity-ui/icons'
import { Button, Chip } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { db } from '../db/db'
import type { Exercise, Workout } from '../db/types'
import { deleteWorkout } from '../db/workouts'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useLongPress } from '../lib/useLongPress'

/** Card enter (staggered, from the list's own `stagger`) and exit (after a delete). */
const cardVariants: Variants = {
  ...fadeUp,
  exit: { opacity: 0, scale: 0.94, transition: { duration: 0.2 } },
}

/** The card that was long-pressed, and where it was on screen at that moment. */
interface MenuState {
  workout: Workout
  rect: DOMRect
}

export function WorkoutsPage() {
  const navigate = useNavigate()
  // Templates in creation order, so e.g. Push / Pull / Legs stay in the order they were made.
  const workouts = useLiveQuery(async () => (await db.workouts.toArray()).sort((a, b) => a.createdAt - b.createdAt))
  const exercisesById = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id!, e])))
  const [menu, setMenu] = useState<MenuState | null>(null)

  const loading = workouts === undefined || exercisesById === undefined

  return (
    <Page
      title="Workouts"
      action={
        <Button size="sm" onPress={() => navigate('/workouts/new')}>
          <Plus />
          New
        </Button>
      }
    >
      {!loading && workouts.length === 0 && (
        <EmptyState
          Icon={LayoutList}
          title="No workouts yet"
          description="Tap New to create a template like Push or Pull, then start it to log your sets."
        />
      )}

      {!loading && workouts.length > 0 && (
        // Its own stagger: the list mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.ul variants={stagger(0.05)} initial="hidden" animate="show" className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {workouts.map((w) => (
              <motion.li key={w.id} layout="position" variants={cardVariants} exit="exit">
                <WorkoutCard
                  workout={w}
                  exercisesById={exercisesById}
                  // The long-pressed card hides while its "lifted" copy is shown on top.
                  lifted={menu?.workout.id === w.id}
                  onOpen={() => navigate(`/workouts/${w.id}`)}
                  onLongPress={(rect) => setMenu({ workout: w, rect })}
                />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <AnimatePresence>
        {menu && exercisesById && (
          <CardMenu
            key={menu.workout.id}
            menu={menu}
            exercisesById={exercisesById}
            onClose={() => setMenu(null)}
            onDelete={async () => {
              await deleteWorkout(menu.workout.id!)
              setMenu(null)
            }}
          />
        )}
      </AnimatePresence>
    </Page>
  )
}

function WorkoutCard({
  workout,
  exercisesById,
  lifted,
  onOpen,
  onLongPress,
}: {
  workout: Workout
  exercisesById: Map<number, Exercise>
  lifted: boolean
  onOpen: () => void
  onLongPress: (rect: DOMRect) => void
}) {
  const longPress = useLongPress((element) => {
    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    onLongPress(element.getBoundingClientRect())
  })

  return (
    <button
      type="button"
      onClick={onOpen}
      {...longPress}
      // select-none + no touch callout: holding the card must not select text or open the browser menu.
      className={`w-full rounded-3xl border border-white/10 bg-surface text-left transition-transform duration-150 select-none [-webkit-touch-callout:none] active:scale-[0.98] ${
        lifted ? 'invisible' : ''
      }`}
    >
      <WorkoutCardContent workout={workout} exercisesById={exercisesById} />
    </button>
  )
}

function WorkoutCardContent({ workout, exercisesById }: { workout: Workout; exercisesById: Map<number, Exercise> }) {
  const exercises = workout.exercises.flatMap((we) => exercisesById.get(we.exerciseId) ?? [])
  // Unique muscle groups, in the order the exercises appear.
  const groups = [...new Set(exercises.map((e) => e.muscleGroup))]
  const count = exercises.length

  return (
    <div className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-semibold">{workout.name}</div>
        <div className="mt-0.5 text-sm text-muted">
          {count === 0 ? 'No exercises yet' : `${count} ${count === 1 ? 'exercise' : 'exercises'}`}
        </div>
        {groups.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {groups.map((g) => (
              <Chip key={g} size="md" variant="secondary">
                {g}
              </Chip>
            ))}
          </div>
        )}
      </div>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </div>
  )
}

/** Space (px) between the lifted card and the Delete button, and the button's height. */
const MENU_GAP = 12
const MENU_ACTION_HEIGHT = 48
/** Minimum distance (px) kept from the top/bottom screen edges. */
const MENU_EDGE = 24

/**
 * Long-press menu: the screen dims, a copy of the card lifts from exactly where the card
 * was, and a two-tap Delete slides in below it. Tapping outside closes it. Rendered into
 * <body> (portal) so it sits above everything, including the tab bar.
 */
function CardMenu({
  menu,
  exercisesById,
  onClose,
  onDelete,
}: {
  menu: MenuState
  exercisesById: Map<number, Exercise>
  onClose: () => void
  onDelete: () => void
}) {
  const { rect, workout } = menu
  // If the card is near the bottom, move it up just enough for the Delete button to fit.
  const maxTop = window.innerHeight - rect.height - MENU_GAP - MENU_ACTION_HEIGHT - MENU_EDGE
  const lift = Math.max(MENU_EDGE, Math.min(rect.top, maxTop)) - rect.top

  return createPortal(
    <div role="dialog" aria-modal aria-label={`${workout.name} options`} className="fixed inset-0 z-50">
      <motion.button
        type="button"
        aria-label="Close"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        // Opaque (not blurred) backdrop: blurring the whole screen is expensive on phones.
        className="absolute inset-0 bg-backdrop"
      />
      <motion.div
        style={{ top: rect.top, left: rect.left, width: rect.width }}
        initial={{ y: 0, scale: 1 }}
        animate={{ y: lift, scale: 1.03, transition: spring.smooth }}
        exit={{ y: 0, scale: 1, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.15, delay: 0.1 } } }}
        className="absolute"
      >
        <div className="rounded-3xl border border-white/10 bg-surface-secondary shadow-[0_16px_48px_rgba(0,0,0,0.8)]">
          <WorkoutCardContent workout={workout} exercisesById={exercisesById} />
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
