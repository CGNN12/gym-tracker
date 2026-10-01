import { LayoutList, PlayFill, Plus } from '@gravity-ui/icons'
import { AlertDialog, Button, Chip } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion, Reorder, useDragControls, type Variants } from 'motion/react'
import { useRef, useState, type Ref } from 'react'
import { useNavigate } from 'react-router'
import { CardMenu } from '../components/CardMenu'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { db } from '../db/db'
import { startSession } from '../db/sessions'
import type { Exercise, Workout } from '../db/types'
import { compareWorkouts, deleteWorkout, reorderWorkouts } from '../db/workouts'
import { fadeUp, pressScale, stagger } from '../lib/motion'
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
  // The user's order (dragged), otherwise creation order (see compareWorkouts).
  const workouts = useLiveQuery(async () => (await db.workouts.toArray()).sort(compareWorkouts))
  const exercisesById = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id!, e])))
  const [menu, setMenu] = useState<MenuState | null>(null)
  // true while the menu leaves because the long press turned into a drag (quick exit, see CardMenu).
  const [menuToDrag, setMenuToDrag] = useState(false)

  // ---- Reordering ----------------------------------------------------------------------
  // While a card is dragged (and until the saved order comes back from the database), the
  // list shows this local order, which Reorder updates as the card passes others.
  const [dragOrder, setDragOrder] = useState<Workout[] | null>(null)
  const [dragging, setDragging] = useState(false)
  // Mirror of dragOrder for the drag-end handler (a state value there would be stale).
  const dragOrderRef = useRef<Workout[] | null>(null)

  // The database now has the new order: drop the local copy (no snap back in between).
  if (dragOrder && !dragging && workouts && sameOrder(workouts, dragOrder)) setDragOrder(null)

  function changeOrder(next: Workout[]) {
    dragOrderRef.current = next
    setDragOrder(next)
  }

  function startDrag() {
    if (!workouts) return
    setMenuToDrag(true)
    setMenu(null)
    changeOrder(workouts)
    setDragging(true)
  }

  async function endDrag() {
    const order = dragOrderRef.current
    if (order && workouts && !sameOrder(workouts, order)) await reorderWorkouts(order.map((w) => w.id!))
    setDragging(false)
  }

  const list = dragOrder ?? workouts
  // Name of the workout already in progress, when ▶ was tapped on a template (null = closed).
  const [activeName, setActiveName] = useState<string | null>(null)

  async function start(workout: Workout) {
    const { session, alreadyActive } = await startSession(workout)
    if (alreadyActive) setActiveName(session.workoutName)
    else navigate('/workouts/live')
  }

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

      {!loading && list && list.length > 0 && (
        // Its own stagger: the list mounts after the data loads, i.e. after the page's stagger already ran.
        // Reorder: hold a card, then move the finger to drag it (see WorkoutItem).
        <Reorder.Group
          as="ul"
          axis="y"
          values={list}
          onReorder={changeOrder}
          variants={stagger(0.05)}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-3"
        >
          <AnimatePresence initial={false}>
            {list.map((w) => (
              <WorkoutItem
                key={w.id}
                workout={w}
                exercisesById={exercisesById}
                // The long-pressed card hides while its "lifted" copy is shown on top.
                lifted={menu?.workout.id === w.id}
                onOpen={() => navigate(`/workouts/${w.id}`)}
                onStart={() => start(w)}
                onLongPress={(rect) => {
                  setMenuToDrag(false)
                  setMenu({ workout: w, rect })
                }}
                onDragStart={startDrag}
                onDragEnd={endDrag}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      )}

      <AnimatePresence custom={menuToDrag}>
        {menu && exercisesById && (
          <CardMenu
            key={menu.workout.id}
            rect={menu.rect}
            label={`${menu.workout.name} options`}
            onClose={() => setMenu(null)}
            onDelete={async () => {
              await deleteWorkout(menu.workout.id!)
              setMenu(null)
            }}
          >
            <WorkoutCardContent workout={menu.workout} exercisesById={exercisesById} />
            {/* The ▶ is only drawn here (the copy is not interactive), so the card looks the same. */}
            {menu.workout.exercises.length > 0 && (
              <div aria-hidden className="absolute inset-y-0 right-4 flex items-center">
                <span className={startButtonClass}>{playIcon}</span>
              </div>
            )}
          </CardMenu>
        )}
      </AnimatePresence>

      <WorkoutInProgressDialog
        name={activeName}
        onClose={() => setActiveName(null)}
        onReturn={() => {
          setActiveName(null)
          navigate('/workouts/live')
        }}
      />
    </Page>
  )
}

/** Same order of ids? */
function sameOrder(a: Workout[], b: Workout[]): boolean {
  return a.length === b.length && a.every((w, i) => w.id === b[i].id)
}

/** Finger movement (px) after the long press that turns the menu into a drag. */
const DRAG_START_PX = 10

/**
 * One template in the list. Holding it opens the Delete menu; moving the finger (still
 * down) after that closes the menu and drags the card instead, from the same touch.
 * Letting go without moving keeps the menu open.
 */
function WorkoutItem({
  ref,
  workout,
  exercisesById,
  lifted,
  onOpen,
  onStart,
  onLongPress,
  onDragStart,
  onDragEnd,
}: {
  ref?: Ref<HTMLLIElement>
  workout: Workout
  exercisesById: Map<number, Exercise>
  lifted: boolean
  onOpen: () => void
  onStart: () => void
  onLongPress: (rect: DOMRect) => void
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const controls = useDragControls()
  const cardRef = useRef<HTMLDivElement>(null)
  const longPress = useLongPress((_, down) => {
    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    // Measure the whole card (the wrapper), not only the tappable area inside it.
    onLongPress(cardRef.current!.getBoundingClientRect())

    // Watch the same finger: if it moves, switch from the menu to dragging. (useLongPress
    // already blocks page scrolling until the finger lifts.)
    let dragging = false
    const move = (e: PointerEvent) => {
      if (dragging || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < DRAG_START_PX) return
      dragging = true
      onDragStart()
      controls.start(e)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (dragging) onDragEnd()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  })
  const canStart = workout.exercises.length > 0

  return (
    <Reorder.Item
      // `ref` lets AnimatePresence measure the item when it's removed.
      ref={ref}
      value={workout}
      dragListener={false}
      dragControls={controls}
      variants={cardVariants}
      exit="exit"
      // Lifted look while dragging (the item is also raised above the others by Reorder).
      whileDrag={{ scale: 1.03, boxShadow: '0 16px 40px rgba(0,0,0,0.8)' }}
      className="relative rounded-3xl"
    >
      <WorkoutCard
        cardRef={cardRef}
        workout={workout}
        exercisesById={exercisesById}
        lifted={lifted}
        canStart={canStart}
        longPress={longPress}
        onOpen={onOpen}
        onStart={onStart}
      />
    </Reorder.Item>
  )
}

function WorkoutCard({
  cardRef,
  workout,
  exercisesById,
  lifted,
  canStart,
  longPress,
  onOpen,
  onStart,
}: {
  cardRef: Ref<HTMLDivElement>
  workout: Workout
  exercisesById: Map<number, Exercise>
  lifted: boolean
  canStart: boolean
  longPress: ReturnType<typeof useLongPress>
  onOpen: () => void
  onStart: () => void
}) {
  return (
    // Two buttons side by side (a button can't contain another one): the card itself opens
    // the editor, ▶ starts the workout. The card shrinks when its own area is pressed.
    <div
      ref={cardRef}
      className={`relative rounded-3xl border border-white/10 bg-surface transition-transform duration-150 has-[.card-open:active]:scale-[0.98] ${
        lifted ? 'invisible' : ''
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        {...longPress}
        // select-none + no touch callout: holding the card must not select text or open the browser menu.
        className="card-open w-full rounded-3xl text-left select-none [-webkit-touch-callout:none]"
      >
        <WorkoutCardContent workout={workout} exercisesById={exercisesById} />
      </button>
      {canStart && (
        <div className="absolute inset-y-0 right-4 flex items-center">
          <StartButton name={workout.name} onPress={onStart} />
        </div>
      )}
    </div>
  )
}

const startButtonClass =
  'flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-[0_6px_20px_rgba(34,197,94,0.25)]'
// Nudged right: a triangle's visual centre is left of its box centre.
const playIcon = <PlayFill aria-hidden className="ml-0.5 size-5" />

/** Green round ▶: starts a workout from this template (green = act). */
function StartButton({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale - 0.06 }}
      aria-label={`Start ${name}`}
      className={startButtonClass}
    >
      {playIcon}
    </motion.button>
  )
}

function WorkoutCardContent({ workout, exercisesById }: { workout: Workout; exercisesById: Map<number, Exercise> }) {
  const exercises = workout.exercises.flatMap((we) => exercisesById.get(we.exerciseId) ?? [])
  // Unique muscle groups, in the order the exercises appear.
  const groups = [...new Set(exercises.map((e) => e.muscleGroup))]
  const count = exercises.length

  return (
    // Right padding leaves room for the ▶ button, which sits on top of the card.
    <div className={`flex items-center gap-3 p-4 ${workout.exercises.length > 0 ? 'pr-20' : ''}`}>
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
    </div>
  )
}

/**
 * Shown when ▶ is tapped while another workout is still in progress: only one runs at a
 * time, so offer to go back to it.
 */
function WorkoutInProgressDialog({
  name,
  onClose,
  onReturn,
}: {
  name: string | null
  onClose: () => void
  onReturn: () => void
}) {
  // Keep the name while the dialog animates out (name turns null on close).
  const [shown, setShown] = useState(name)
  if (name != null && name !== shown) setShown(name)

  return (
    // Opaque (not "blur") backdrop: blurring the whole page is expensive on phones.
    <AlertDialog.Backdrop variant="opaque" isOpen={name != null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Container placement="center">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Heading>Workout in progress</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            <p>
              <strong>{shown}</strong> is still running. Finish or cancel it before starting another one.
            </p>
          </AlertDialog.Body>
          <AlertDialog.Footer>
            <Button variant="secondary" onPress={onClose}>
              Close
            </Button>
            <Button onPress={onReturn}>Return to workout</Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  )
}
