import { Check, ChevronDown, ChevronLeft, LayoutList, Plus, Stopwatch } from '@gravity-ui/icons'
import { AlertDialog, Button, Drawer, FieldError, Input, Label, TextField } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion, Reorder, useDragControls, type Variants } from 'motion/react'
import { useCallback, useMemo, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { useBlocker, useLocation, useNavigate, useParams, type BlockerFunction } from 'react-router'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { EmptyState } from '../components/EmptyState'
import { ExercisePickerSheet } from '../components/ExercisePickerSheet'
import { RestTimePicker } from '../components/RestTimePicker'
import { SetList, type DraftSet } from '../components/SetList'
import { db } from '../db/db'
import type { Exercise, TemplateSet, Workout, WorkoutExercise } from '../db/types'
import { blankSet, DEFAULT_SETS, findDuplicateWorkoutName, saveWorkout } from '../db/workouts'
import { formatDuration } from '../lib/format'
import { fadeUp, pressScale, spring, stagger } from '../lib/motion'
import { useLongPress } from '../lib/useLongPress'
import { isKeepView, KEEP_VIEW } from '../navigation'

/** An exercise row in the editor draft: like WorkoutExercise, but each set has a React key. */
type DraftExercise = Omit<WorkoutExercise, 'sets'> & { sets: DraftSet[] }

// Keys only need to be unique while the app is open, so a simple counter is enough.
let nextSetKey = 0
const makeSet = (from: TemplateSet = blankSet()): DraftSet => ({
  weightKg: from.weightKg,
  reps: from.reps,
  key: nextSetKey++,
})

const toDraft = (exercises: WorkoutExercise[]): DraftExercise[] =>
  exercises.map((e) => ({ ...e, sets: e.sets.map((s) => makeSet(s)) }))

/** Back to the stored shape (drops the React keys). Also used to detect unsaved changes. */
const fromDraft = (rows: DraftExercise[]): WorkoutExercise[] =>
  rows.map((r) => ({
    exerciseId: r.exerciseId,
    sets: r.sets.map(({ weightKg, reps }) => ({ weightKg, reps })),
    restSec: r.restSec,
  }))

/**
 * /workouts/new → create a template, /workouts/:id → edit one.
 *
 * Edits live in a local draft and are written to the database only on Save.
 * Leaving with unsaved changes (Back button, Android back gesture) asks first.
 */
export function WorkoutEditorPage() {
  const { workoutId } = useParams()
  const isNew = workoutId === 'new'
  const id = Number(workoutId)

  // The template and the exercise library are loaded together, so the editor mounts once,
  // complete, right at the start of the page transition. (Loading them one after the other
  // built the page in several waves while it was sliding in, which dropped frames on phones.)
  // undefined = still loading; workout null = new template or not found.
  const data = useLiveQuery(async () => {
    const [workout, exercises] = await Promise.all([
      isNew || !Number.isInteger(id) ? undefined : db.workouts.get(id),
      db.exercises.toArray(),
    ])
    return { workout: workout ?? null, exercisesById: new Map(exercises.map((e) => [e.id!, e])) }
  }, [isNew, id])

  // Keep the first loaded version: the draft is initialised from it once, and later
  // database changes (e.g. our own Save) must not reset the editor.
  const [initial, setInitial] = useState<Workout | undefined>(undefined)
  if (initial == null && data?.workout) setInitial(data.workout)

  if (!data) return null // loading: IndexedDB answers within a frame or two
  if (isNew) return <WorkoutEditor exercisesById={data.exercisesById} />
  if (initial) return <WorkoutEditor workout={initial} exercisesById={data.exercisesById} />
  return <NotFound />
}

/** Enter/exit for exercise rows; `layout` makes the remaining rows glide into place. */
const rowVariants: Variants = {
  enter: { opacity: 0, scale: 0.96 },
  shown: { opacity: 1, scale: 1, transition: spring.smooth },
  leave: { opacity: 0, scale: 0.96, transition: { duration: 0.15 } },
}

function WorkoutEditor({ workout, exercisesById }: { workout?: Workout; exercisesById: Map<number, Exercise> }) {
  const navigate = useNavigate()
  const location = useLocation()

  const [name, setName] = useState(workout?.name ?? '')
  const [rows, setRows] = useState<DraftExercise[]>(() => toDraft(workout?.exercises ?? []))
  const [nameError, setNameError] = useState<string | null>(null)
  // One row is open at a time, so the list stays short and scannable.
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  // Exercise whose rest time is being edited in the rest sheet (null = sheet closed).
  const [restFor, setRestFor] = useState<number | null>(null)

  // What's in the database right now (undefined = a new template that was never saved).
  // Saving keeps the editor open and updates this, so "unsaved changes" = draft ≠ saved.
  const [saved, setSaved] = useState<Pick<Workout, 'id' | 'name' | 'exercises'> | undefined>(workout)
  // Shows "Saved" on the button until the next edit.
  const [justSaved, setJustSaved] = useState(false)

  const dirty = saved
    ? name !== saved.name || JSON.stringify(fromDraft(rows)) !== JSON.stringify(saved.exercises)
    : name.trim() !== '' || rows.length > 0

  // ---- Leaving the page ---------------------------------------------------------------
  // The path this editor lives on (/workouts/new becomes /workouts/5 after the first save).
  // While the page animates out, the URL is already the next one, so the blocker must
  // only guard navigations *away from this path*.
  const [ownPath, setOwnPath] = useState(location.pathname)
  // Set right before we navigate away on purpose (after Discard).
  const leaving = useRef(false)

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      !leaving.current &&
      dirty &&
      !isKeepView(nextLocation.state) &&
      currentLocation.pathname === ownPath &&
      nextLocation.pathname !== ownPath,
    [dirty, ownPath],
  )
  const blocker = useBlocker(shouldBlock)

  // Opened directly (e.g. after a reload) = this is the first history entry. Captured on
  // mount: the URL update after a first save gets a new location key.
  const [openedDirectly] = useState(location.key === 'default')

  function goBack() {
    // Opened from the list → step back in history (so Android back doesn't return here).
    // Opened directly → there's nothing to go back to, so replace.
    if (openedDirectly) navigate('/workouts', { replace: true })
    else navigate(-1)
  }

  // ---- Editing -------------------------------------------------------------------------
  const addedIds = useMemo(() => new Set(rows.map((r) => r.exerciseId)), [rows])

  const addExercises = useCallback((picked: Exercise[]) => {
    setRows((prev) => [
      ...prev,
      ...picked.map((e) => ({
        exerciseId: e.id!,
        sets: Array.from({ length: DEFAULT_SETS }, () => makeSet()),
        restSec: e.defaultRestSec,
      })),
    ])
  }, [])

  function updateRow(exerciseId: number, patch: Partial<DraftExercise>) {
    setRows((prev) => prev.map((r) => (r.exerciseId === exerciseId ? { ...r, ...patch } : r)))
  }

  function removeRow(exerciseId: number) {
    setRows((prev) => prev.filter((r) => r.exerciseId !== exerciseId))
  }

  async function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setNameError('Give this workout a name')
      return
    }
    const duplicate = await findDuplicateWorkoutName(trimmed, saved?.id)
    if (duplicate) {
      setNameError(`"${duplicate}" already exists`)
      return
    }
    // Drop rows whose exercise no longer exists (defensive; deleting an exercise already cleans templates).
    const valid = rows.filter((r) => exercisesById.has(r.exerciseId))
    const exercises = fromDraft(valid)
    const id = await saveWorkout(saved?.id, trimmed, exercises)

    // Stay on the page; the saved version becomes the new baseline.
    setSaved({ id, name: trimmed, exercises })
    setName(trimmed)
    setRows(valid)
    setJustSaved(true)
    if (!saved) {
      // First save of a new template: point the URL at it (so a reload opens it) without
      // a page transition — the editor stays mounted (see KEEP_VIEW in navigation.ts).
      const path = `/workouts/${id}`
      setOwnPath(path)
      navigate(path, { replace: true, state: KEEP_VIEW })
    }
  }

  // Rows whose exercise is missing are skipped.
  const visibleRows = rows.filter((r) => exercisesById.has(r.exerciseId))

  return (
    <motion.div variants={stagger(0.06, 0.05)} initial="hidden" animate="show" className="flex min-h-full flex-col gap-5">
      <header className="flex flex-col items-start gap-2">
        <Button variant="ghost" size="sm" onPress={goBack} className="-ml-3">
          <ChevronLeft />
          Workouts
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">{saved ? 'Edit workout' : 'New workout'}</h1>
      </header>

      <motion.div variants={fadeUp}>
        <TextField
          value={name}
          onChange={(v) => {
            setName(v)
            setNameError(null)
          }}
          isInvalid={nameError != null}
        >
          <Label>Name</Label>
          <Input placeholder="e.g. Push" />
          <FieldError>{nameError}</FieldError>
        </TextField>
      </motion.div>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
          Exercises{visibleRows.length > 0 && ` · ${visibleRows.length}`}
        </h2>

        {/* Hold a card (~0.45 s) to lift it, then drag to reorder. Reorder handles the
            gliding of the other cards and auto-scrolls the page near the screen edges. */}
        <Reorder.Group as="ul" axis="y" values={visibleRows} onReorder={setRows} className="flex flex-col gap-2">
          {/* initial={false}: the cards are there on the first render (data is loaded
              before the editor mounts), so they appear without their enter animation while
              the page slides in. Adding/removing cards later still animates. */}
          <AnimatePresence initial={false} mode="popLayout">
            {visibleRows.map((row) => (
              <ExerciseItem
                key={row.exerciseId}
                row={row}
                exercise={exercisesById.get(row.exerciseId)!}
                expanded={expandedId === row.exerciseId}
                onToggle={() => setExpandedId((cur) => (cur === row.exerciseId ? null : row.exerciseId))}
                // A tall, open card is hard to move: close it before the drag starts.
                onDragStart={() => setExpandedId(null)}
                onEditRest={() => setRestFor(row.exerciseId)}
                onChange={(patch) => updateRow(row.exerciseId, patch)}
                onRemove={() => removeRow(row.exerciseId)}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>

        <AnimatePresence initial={false}>
          {visibleRows.length === 0 && (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="rounded-3xl border border-dashed border-border px-4 py-6 text-center text-muted"
            >
              No exercises yet. Add some from your library.
            </motion.p>
          )}
        </AnimatePresence>

        <motion.div layout="position" transition={spring.smooth}>
          <Button variant="secondary" fullWidth onPress={() => setPickerOpen(true)}>
            <Plus />
            Add exercises
          </Button>
        </motion.div>
      </motion.section>

      {/* Bottom action bar. It stays at the bottom of the screen (sticky) on a solid black
          background, and the gradient above it lets content fade out as it scrolls
          underneath, so nothing ever looks stacked on top of the Save button. It's the
          last element of the page, so at the end of scrolling everything above it is
          fully visible. The page itself has no bottom padding here (see AnimatedOutlet). */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-linear-to-t from-background to-transparent" />
        <Button fullWidth size="lg" onPress={save} isDisabled={!dirty}>
          {/* After saving, the label crossfades to "Saved" until the next edit. */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={justSaved && !dirty ? 'saved' : 'save'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2"
            >
              {justSaved && !dirty ? (
                <>
                  <Check aria-hidden className="size-5" />
                  Saved
                </>
              ) : (
                'Save'
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>

      <ExercisePickerSheet isOpen={pickerOpen} onOpenChange={setPickerOpen} addedIds={addedIds} onAdd={addExercises} />

      <RestSheet
        row={rows.find((r) => r.exerciseId === restFor)}
        exercise={restFor != null ? exercisesById.get(restFor) : undefined}
        onChange={(restSec) => restFor != null && updateRow(restFor, { restSec })}
        onClose={() => setRestFor(null)}
      />

      <DiscardChangesDialog
        isOpen={blocker.state === 'blocked'}
        onKeepEditing={() => blocker.reset?.()}
        onDiscard={() => {
          leaving.current = true
          blocker.proceed?.()
        }}
      />
    </motion.div>
  )
}

type ExerciseSlotProps = {
  row: DraftExercise
  exercise: Exercise
  expanded: boolean
  onToggle: () => void
  onEditRest: () => void
  onChange: (patch: Partial<DraftExercise>) => void
  onRemove: () => void
}

/**
 * A draggable list item around ExerciseSlot. The drag doesn't start on touch (that would
 * fight with scrolling the page); it starts after holding the card header, from the same
 * pointer that is already down, so the finger can move straight on without lifting.
 */
function ExerciseItem({
  ref,
  onDragStart,
  ...slot
}: ExerciseSlotProps & { ref?: Ref<HTMLLIElement>; onDragStart: () => void }) {
  const controls = useDragControls()
  const longPress = useLongPress((_, event) => {
    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    onDragStart()
    controls.start(event)
  })

  return (
    <Reorder.Item
      // `ref` lets AnimatePresence's popLayout measure the item when it's removed.
      ref={ref}
      value={slot.row}
      dragListener={false}
      dragControls={controls}
      variants={rowVariants}
      initial="enter"
      animate="shown"
      exit="leave"
      // Lifted look while dragging (the item is also raised above the others by Reorder).
      whileDrag={{ scale: 1.03, boxShadow: '0 16px 40px rgba(0,0,0,0.8)' }}
      className="relative rounded-3xl"
    >
      <ExerciseSlot {...slot} headerProps={longPress} />
    </Reorder.Item>
  )
}

/**
 * One exercise in the template. Collapsed: name, equipment, "3 sets" and the blue rest pill.
 * Tap to expand the sets (kg × reps) and Remove (two taps). The rest pill opens the rest sheet.
 * Hold the header to drag the card (see ExerciseItem).
 */
function ExerciseSlot({
  row,
  exercise,
  expanded,
  onToggle,
  onEditRest,
  onChange,
  onRemove,
  headerProps,
}: ExerciseSlotProps & { headerProps?: HTMLAttributes<HTMLDivElement> }) {
  const count = row.sets.length

  return (
    <div className="rounded-3xl bg-surface">
      {/* select-none + no touch callout: holding the header must not select text or open the browser menu. */}
      <div {...headerProps} className="flex items-center gap-1 pr-1 select-none [-webkit-touch-callout:none]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="min-w-0 flex-1 rounded-3xl py-4 pl-4 text-left transition-transform duration-150 active:scale-[0.98]"
        >
          <div className="truncate font-medium">{exercise.name}</div>
          <div className="mt-0.5 text-sm text-muted">{exercise.equipment}</div>
          <div className="text-sm text-muted">
            {count} {count === 1 ? 'set' : 'sets'}
          </div>
        </button>

        <RestPill restSec={row.restSec} onPress={onEditRest} />

        {/* Same action as tapping the name; hidden from screen readers to avoid a duplicate button. */}
        <button
          type="button"
          onClick={onToggle}
          aria-hidden
          tabIndex={-1}
          className="flex size-11 shrink-0 items-center justify-center text-muted"
        >
          <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={spring.snappy}>
            <ChevronDown className="size-4" />
          </motion.span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="details"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: spring.smooth }}
            exit={{ height: 0, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.1 } } }}
            // Clip while the height animates, so the content doesn't spill over the next row.
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-3 px-3 pb-4">
              <SetList sets={row.sets} onChange={(sets) => onChange({ sets })} makeSet={makeSet} />
              <ConfirmDeleteButton label="Remove" iconWhenArmed size="sm" onConfirm={onRemove} className="w-24 self-start" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Blue pill with the exercise's rest time (blue = rest/time, see theme.css). The digits roll on change. */
function RestPill({ restSec, onPress }: { restSec: number; onPress: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      aria-label={`Rest time ${formatDuration(restSec)}. Change`}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-rest-soft px-3 text-sm font-semibold text-rest-soft-foreground ring-1 ring-rest ring-inset"
    >
      <Stopwatch aria-hidden className="size-4" />
      <span className="relative overflow-hidden tabular-nums">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={restSec}
            className="block"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={spring.snappy}
          >
            {formatDuration(restSec)}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  )
}

/** Bottom sheet with the full rest-time picker for one exercise. Changes apply to the draft immediately. */
function RestSheet({
  row,
  exercise,
  onChange,
  onClose,
}: {
  row: DraftExercise | undefined
  exercise: Exercise | undefined
  onChange: (restSec: number) => void
  onClose: () => void
}) {
  // Keep showing the last exercise while the sheet slides out (row turns undefined on close).
  const [shown, setShown] = useState({ row, exercise })
  if (row && exercise && (row !== shown.row || exercise !== shown.exercise)) setShown({ row, exercise })

  return (
    <Drawer.Backdrop isOpen={row != null} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog>
          <Drawer.Handle />
          <Drawer.Header>
            <Drawer.Heading>Rest · {shown.exercise?.name}</Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="mt-4">
            {shown.row && <RestTimePicker value={shown.row.restSec} onChange={onChange} label="Rest" />}
          </Drawer.Body>
          <Drawer.Footer className="mt-5">
            <Button fullWidth onPress={onClose}>
              Done
            </Button>
          </Drawer.Footer>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

/**
 * Asked when leaving the editor with unsaved changes (Back button or Android back).
 * A centered alert dialog (not a bottom sheet): it's a yes/no question that interrupts
 * navigation, so it sits in the middle of the screen and can't be dragged away.
 */
function DiscardChangesDialog({
  isOpen,
  onKeepEditing,
  onDiscard,
}: {
  isOpen: boolean
  onKeepEditing: () => void
  onDiscard: () => void
}) {
  return (
    // Opaque (not "blur") backdrop: blurring the whole page is expensive on phones.
    <AlertDialog.Backdrop variant="opaque" isOpen={isOpen} onOpenChange={(open) => !open && onKeepEditing()}>
      <AlertDialog.Container placement="center">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Heading>Discard changes?</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            <p>Your edits to this workout haven't been saved.</p>
          </AlertDialog.Body>
          <AlertDialog.Footer>
            <Button variant="secondary" onPress={onKeepEditing}>
              Keep editing
            </Button>
            <Button variant="danger" onPress={onDiscard}>
              Discard
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  )
}

function NotFound() {
  const navigate = useNavigate()
  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col items-center">
      <EmptyState Icon={LayoutList} title="Workout not found" description="It may have been deleted." />
      <motion.div variants={fadeUp}>
        <Button variant="secondary" onPress={() => navigate('/workouts', { replace: true })}>
          Back to workouts
        </Button>
      </motion.div>
    </motion.div>
  )
}
