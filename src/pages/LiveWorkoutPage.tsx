import { Check, ChevronLeft, Clock, LayoutList, Plus, Stopwatch, TrashBin } from '@gravity-ui/icons'
import { AlertDialog, Button } from '@heroui/react'
import { AnimatePresence, motion, Reorder, useDragControls, type Variants } from 'motion/react'
import { memo, useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { EmptyState } from '../components/EmptyState'
import { ExercisePickerSheet } from '../components/ExercisePickerSheet'
import { FinishButton } from '../components/FinishButton'
import { LiveSetList, type LiveSet } from '../components/LiveSetList'
import { NoteButton, NoteSheet } from '../components/NoteSheet'
import { RestCapsule } from '../components/RestCapsule'
import { RestPill, RestSheet } from '../components/RestSheet'
import { UNDO_MS, UndoToast } from '../components/UndoToast'
import { db } from '../db/db'
import {
  cancelSession,
  finishSession,
  getActiveSession,
  getPreviousSets,
  isSetReady,
  saveSessionState,
} from '../db/sessions'
import type { Exercise, RestTimer, Session, SessionExercise, SessionSet, SetLog } from '../db/types'
import { DEFAULT_SETS, MAX_SETS } from '../db/workouts'
import { formatDuration, formatElapsed } from '../lib/format'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { useLongPress } from '../lib/useLongPress'
import { useNow } from '../lib/useNow'

interface LiveData {
  session: Session
  exercisesById: Map<number, Exercise>
  previous: Map<number, SetLog[]>
}

/** Stable empty list, so memoized set lists don't re-render for exercises never done before. */
const NO_PREVIOUS: SetLog[] = []

/** An exercise on the workout screen: like SessionExercise, but each set has a React key. */
type LiveExercise = Omit<SessionExercise, 'sets'> & { sets: LiveSet[] }

// Keys only need to be unique while the app is open, so a simple counter is enough.
let nextSetKey = 0
const withKey = (set: SessionSet): LiveSet => ({ ...set, key: nextSetKey++ })
const blankSet = (target: SessionSet['target']): LiveSet =>
  withKey({ target, weightKg: null, reps: null, rir: null, completedAt: null })

const toLive = (exercises: SessionExercise[]): LiveExercise[] =>
  exercises.map((e) => ({ ...e, sets: e.sets.map(withKey) }))

/** Back to the stored shape (drops the React keys). */
const fromLive = (exercises: LiveExercise[]): SessionExercise[] =>
  exercises.map((e) => ({
    exerciseId: e.exerciseId,
    restSec: e.restSec,
    ...(e.note ? { note: e.note } : {}),
    sets: e.sets.map((s) => ({
      target: s.target,
      weightKg: s.weightKg,
      reps: s.reps,
      ...(s.durationSec != null ? { durationSec: s.durationSec } : {}),
      rir: s.rir,
      completedAt: s.completedAt,
      ...(s.warmup ? { warmup: true } : {}),
    })),
  }))

/**
 * /workouts/live — the workout in progress.
 *
 * Everything the page needs is loaded once, together, before it renders (so it mounts
 * complete while it slides in). From then on the page's own state is the source of
 * truth and every change is written straight to the database, so closing the app loses
 * nothing. (A useLiveQuery would re-run all of these queries on each of our own writes,
 * i.e. on every keystroke.)
 */
export function LiveWorkoutPage() {
  // undefined = loading, null = no workout in progress.
  const [data, setData] = useState<LiveData | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const session = await getActiveSession()
      if (!session) return null
      const [exercises, previous] = await Promise.all([
        db.exercises.toArray(),
        getPreviousSets(session.exercises.map((e) => e.exerciseId)),
      ])
      return { session, exercisesById: new Map(exercises.map((e) => [e.id!, e])), previous }
    })().then((result) => alive && setData(result))
    return () => {
      alive = false
    }
  }, [])

  if (data === undefined) return null // IndexedDB answers within a frame or two
  if (data === null) return <NoWorkout />
  return <LiveWorkout data={data} />
}

function LiveWorkout({ data }: { data: LiveData }) {
  const { session, exercisesById } = data
  const navigate = useNavigate()
  const location = useLocation()
  const [exercises, setExercises] = useState(() => toLive(session.exercises))
  // Grows when exercises are added during the workout.
  const [previous, setPrevious] = useState(data.previous)
  const [pickerOpen, setPickerOpen] = useState(false)
  // The card being dragged (it shrinks to its header, see LiveExerciseItem); null = none.
  const [draggingId, setDraggingId] = useState<number | null>(null)
  // While dragging, the header capsule turns into a trash can; true = the finger is on it.
  const [overTrash, setOverTrash] = useState(false)
  const overTrashRef = useRef(false)
  const headerRef = useRef<HTMLDivElement>(null)
  // Refs mirror the latest values for the drag handlers, which must stay stable (memoized cards).
  const draggingRef = useRef<number | null>(null)
  const exercisesRef = useRef(exercises)
  useEffect(() => {
    exercisesRef.current = exercises
  }, [exercises])
  // The last removed exercise, restorable for UNDO_MS (null = nothing to undo).
  const [removed, setRemoved] = useState<{ id: number; exercise: LiveExercise; index: number } | null>(null)
  const [dialog, setDialog] = useState<'unfinished' | 'empty' | null>(null)
  // A rest that already ended while the app was closed is dropped.
  const [rest, setRest] = useState<RestTimer | null>(() =>
    session.rest && session.rest.endsAt > Date.now() ? session.rest : null,
  )
  // true for a moment after a rest ends (the capsule flashes "Rest over").
  const [restOver, setRestOver] = useState(false)
  // Exercise whose rest time is being edited in the rest sheet (null = closed). Keyed like the note sheet.
  const [restFor, setRestFor] = useState<{ exerciseId: number; key: number } | null>(null)
  const openRest = useCallback((exerciseId: number) => setRestFor({ exerciseId, key: Date.now() }), [])
  const closeRest = useCallback((key: number) => setRestFor((r) => (r?.key === key ? null : r)), [])
  // Exercise whose note is open in the note sheet (null = closed). Each opening gets its own
  // key, so reopening while the last sheet is still shrinking away starts a fresh sheet.
  const [noteFor, setNoteFor] = useState<{ exerciseId: number; key: number } | null>(null)
  const openNote = useCallback((exerciseId: number) => setNoteFor({ exerciseId, key: Date.now() }), [])
  // Only closes the sheet it came from (a newer one may already be open).
  const closeNote = useCallback((key: number) => setNoteFor((n) => (n?.key === key ? null : n)), [])
  const keyboardOpen = useKeyboardOpen()

  // ---- Saving: every change goes to the database right away -------------------------------
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    saveSessionState(session.id!, fromLive(exercises), rest)
  }, [session.id, exercises, rest])

  // ---- Rest countdown ----------------------------------------------------------------------
  // One timeout for the end of the rest (the displayed time is computed from endsAt, see
  // RestCapsule). If the app was in the background, it fires late and stays silent.
  useEffect(() => {
    if (!rest) return
    const id = window.setTimeout(() => {
      setRest(null)
      if (document.visibilityState !== 'visible') return
      navigator.vibrate?.([200, 100, 200]) // two pulses: time to lift
      setRestOver(true)
    }, rest.endsAt - Date.now())
    return () => window.clearTimeout(id)
  }, [rest])

  useEffect(() => {
    if (!restOver) return
    const id = window.setTimeout(() => setRestOver(false), 1800)
    return () => window.clearTimeout(id)
  }, [restOver])

  const startRest = useCallback((exerciseId: number, restSec: number) => {
    setRestOver(false)
    setRest(restSec > 0 ? { exerciseId, endsAt: Date.now() + restSec * 1000, durationSec: restSec } : null)
  }, [])

  function adjustRest(deltaSec: number) {
    setRest((r) => {
      if (!r) return r
      const endsAt = r.endsAt + deltaSec * 1000
      // Taking off more than what's left simply ends the rest (silently, like Skip).
      if (endsAt - Date.now() < 1000) return null
      return { ...r, endsAt, durationSec: Math.max(1, r.durationSec + deltaSec) }
    })
  }

  // ---- Leaving ---------------------------------------------------------------------------
  // Opened from the Workouts list → step back in history; opened directly (reload) → replace.
  const [openedDirectly] = useState(location.key === 'default')
  function leave() {
    if (openedDirectly) navigate('/workouts', { replace: true })
    else navigate(-1)
  }

  // ---- Editing sets (stable callbacks, so only the changed exercise re-renders) ------------
  const updateExercise = useCallback(
    (exerciseId: number, update: (e: LiveExercise) => LiveExercise) =>
      setExercises((prev) => prev.map((e) => (e.exerciseId === exerciseId ? update(e) : e))),
    [],
  )

  const updateSet = useCallback(
    (exerciseId: number, key: number, update: (set: LiveSet) => LiveSet) =>
      updateExercise(exerciseId, (e) => ({ ...e, sets: e.sets.map((s) => (s.key === key ? update(s) : s)) })),
    [updateExercise],
  )

  const onSetChange = useCallback(
    (exerciseId: number, key: number, patch: Partial<SessionSet>) =>
      updateSet(exerciseId, key, (s) => {
        const next = { ...s, ...patch }
        // Clearing kg, reps or the time of a completed set un-completes it (its tick disappears).
        return isSetReady(next) ? next : { ...next, completedAt: null }
      }),
    [updateSet],
  )

  const onToggleSet = useCallback(
    (exerciseId: number, key: number, completing: boolean, restSec: number) => {
      updateSet(exerciseId, key, (s) => ({ ...s, completedAt: completing ? Date.now() : null }))
      if (!completing) return
      navigator.vibrate?.(10) // a short tick, where supported
      // Completing a set starts this exercise's rest (restarting any rest that's running).
      startRest(exerciseId, restSec)
    },
    [updateSet, startRest],
  )

  function undoRemove() {
    if (!removed) return
    const { exercise, index } = removed
    // Back to where it was (or the end, if the list got shorter meanwhile).
    setExercises((prev) =>
      prev.some((e) => e.exerciseId === exercise.exerciseId)
        ? prev
        : [...prev.slice(0, index), exercise, ...prev.slice(index)],
    )
    setRemoved(null)
  }

  // Undo is offered for a few seconds; a newer removal replaces the older one.
  useEffect(() => {
    if (!removed) return
    const id = window.setTimeout(() => setRemoved(null), UNDO_MS)
    return () => window.clearTimeout(id)
  }, [removed])

  // A new set copies the previous set's targets (placeholders); its values start empty.
  // It's always a working set, even when the previous one is a warm-up.
  const onAddSet = useCallback(
    (exerciseId: number) =>
      updateExercise(exerciseId, (e) => {
        if (e.sets.length >= MAX_SETS) return e
        const last = e.sets.at(-1)?.target
        const target = {
          weightKg: last?.weightKg ?? null,
          reps: last?.reps ?? null,
          ...(last?.durationSec != null ? { durationSec: last.durationSec } : {}),
        }
        return { ...e, sets: [...e.sets, blankSet(target)] }
      }),
    [updateExercise],
  )

  // The last set can't be removed (the swipe is disabled then, see LiveSetList).
  const onRemoveSet = useCallback(
    (exerciseId: number, key: number) =>
      updateExercise(exerciseId, (e) => (e.sets.length > 1 ? { ...e, sets: e.sets.filter((s) => s.key !== key) } : e)),
    [updateExercise],
  )

  // ---- Drag to the trash ------------------------------------------------------------------
  // The finger is "on the trash" anywhere above the bottom edge of the header capsule
  // (a little extra margin below it, and the status bar area above it, count too).
  const onDragMove = useCallback((_x: number, y: number) => {
    const rect = headerRef.current?.getBoundingClientRect()
    const over = rect != null && y <= rect.bottom + 8
    if (over === overTrashRef.current) return
    overTrashRef.current = over
    setOverTrash(over)
    if (over) navigator.vibrate?.(15) // "you're on the trash"
  }, [])

  const onDragChange = useCallback((exerciseId: number | null) => {
    if (exerciseId != null) {
      draggingRef.current = exerciseId
      setDraggingId(exerciseId)
      return
    }
    // The finger lifted: on the trash → remove the card (with Undo); elsewhere → just a reorder.
    const dragged = draggingRef.current
    const dropOnTrash = overTrashRef.current
    draggingRef.current = null
    overTrashRef.current = false
    setDraggingId(null)
    setOverTrash(false)
    if (!dropOnTrash || dragged == null) return
    const index = exercisesRef.current.findIndex((e) => e.exerciseId === dragged)
    if (index === -1) return
    navigator.vibrate?.(30)
    setRemoved({ id: Date.now(), exercise: exercisesRef.current[index], index })
    setExercises((prev) => prev.filter((e) => e.exerciseId !== dragged))
  }, [])

  // Exercises added here get blank sets and their library rest time; their "Previous"
  // values are loaded right away. The template itself never changes.
  const addedIds = useMemo(() => new Set(exercises.map((e) => e.exerciseId)), [exercises])
  const addExercises = useCallback((picked: Exercise[]) => {
    setExercises((prev) => [
      ...prev,
      ...picked.map((e) => ({
        exerciseId: e.id!,
        restSec: e.defaultRestSec,
        sets: Array.from({ length: DEFAULT_SETS }, () => blankSet({ weightKg: null, reps: null })),
      })),
    ])
    getPreviousSets(picked.map((e) => e.id!)).then((found) =>
      setPrevious((prev) => new Map([...prev, ...found])),
    )
  }, [])

  // Changes this exercise's rest for the coming sets (the running countdown keeps going).
  const onRestChange = useCallback(
    (restSec: number) =>
      setExercises((prev) => prev.map((e) => (e.exerciseId === restFor?.exerciseId ? { ...e, restSec } : e))),
    [restFor],
  )
  const restRow = exercises.find((e) => e.exerciseId === restFor?.exerciseId)

  // A note of only spaces counts as no note.
  const onNoteChange = useCallback(
    (exerciseId: number, note: string) =>
      updateExercise(exerciseId, (e) => ({ ...e, note: note.trim() || undefined })),
    [updateExercise],
  )
  const noteRow = exercises.find((e) => e.exerciseId === noteFor?.exerciseId)

  // ---- Finish / cancel --------------------------------------------------------------------
  const visible = exercises.filter((e) => exercisesById.has(e.exerciseId))
  const allSets = visible.flatMap((e) => e.sets)
  const doneCount = allSets.filter((s) => s.completedAt != null).length
  const openSets = allSets.length - doneCount
  const openExercises = visible.filter((e) => e.sets.some((s) => s.completedAt == null)).length

  async function finish() {
    await finishSession(session.id!, fromLive(visible))
    // The summary takes this page's place in the history: Back from it goes to where
    // the workout was opened from, never back into a finished workout.
    navigate(`/workouts/summary/${session.id}`, { replace: true })
  }

  async function cancel() {
    await cancelSession(session.id!)
    leave()
  }

  function onFinishPress() {
    if (doneCount === 0) setDialog('empty')
    else if (openSets > 0) setDialog('unfinished')
    else finish()
  }

  return (
    <div className="flex min-h-full flex-col">
      {/* Floating header capsule (same look as the bottom tab bar): the clock and Finish stay
          in reach while scrolling. It sticks 12px below the status bar. Sticky offsets count
          from the page's top padding, so `top` subtracts that padding first. */}
      <header
        style={{ top: 'calc(env(safe-area-inset-top) + 0.75rem - max(1.5rem, env(safe-area-inset-top)))' }}
        className="sticky z-10"
      >
        {/* Above the capsule, scrolled content fades into black instead of showing under
            the status bar. (A gradient, not a blur: blur on sticky elements drops frames.) */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-x-4 -top-24 bottom-1/2 bg-linear-to-b from-background from-75% to-transparent"
        />
        <motion.div
          ref={headerRef}
          initial={{ y: -16, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: overTrash ? 1.04 : 1 }}
          transition={{ ...spring.smooth, delay: 0.1, scale: spring.snappy }}
          className={`relative flex items-center gap-1 overflow-hidden rounded-full border p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] transition-colors duration-200 ${
            overTrash ? 'border-danger bg-danger' : draggingId != null ? 'border-danger bg-surface' : 'border-white/10 bg-surface'
          }`}
        >
          {/* While a card is dragged, the capsule's content turns into a trash can: drop the
              card here to remove it. The normal content stays in place (invisible), so the
              capsule keeps its size. */}
          <AnimatePresence>
            {draggingId != null && (
              <motion.div
                key="trash"
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 16, opacity: 0, transition: { duration: 0.15 } }}
                transition={spring.snappy}
                aria-live="polite"
                className={`absolute inset-0 flex items-center justify-center gap-2 font-semibold ${
                  overTrash ? 'text-danger-foreground' : 'text-danger-soft-foreground'
                }`}
              >
                {/* The lid "opens" (the icon hops and tilts) while the card is over it. */}
                <motion.span
                  animate={overTrash ? { y: -2, rotate: -12, scale: 1.25 } : { y: 0, rotate: 0, scale: 1 }}
                  transition={spring.bouncy}
                  className="flex"
                >
                  <TrashBin aria-hidden className="size-5" />
                </motion.span>
                {overTrash ? 'Release to remove' : 'Drop here to remove'}
              </motion.div>
            )}
          </AnimatePresence>
          <motion.div
            animate={draggingId != null ? { y: -16, opacity: 0 } : { y: 0, opacity: 1 }}
            transition={spring.snappy}
            inert={draggingId != null}
            className="flex min-w-0 flex-1 items-center gap-1"
          >
            <Button isIconOnly variant="ghost" onPress={leave} aria-label="Back to workouts" className="rounded-full">
              <ChevronLeft />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg leading-tight font-semibold">{session.workoutName}</h1>
              <div className="flex items-center gap-2">
                <ElapsedClock startedAt={session.startedAt} />
                {/* While typing, the rest capsule hides; a small countdown stays visible here. */}
                <AnimatePresence>
                  {keyboardOpen && rest && <MiniRest key="mini" endsAt={rest.endsAt} />}
                </AnimatePresence>
              </div>
            </div>
            <FinishButton
              progress={allSets.length === 0 ? 0 : doneCount / allSets.length}
              progressLabel={`${doneCount} of ${allSets.length} sets done`}
              onPress={onFinishPress}
            />
          </motion.div>
        </motion.div>
      </header>

      <motion.div variants={stagger(0.06, 0.05)} initial="hidden" animate="show" className="mt-4 flex flex-col gap-3">
        {/* Hold a card's header (~0.45 s) to lift it, then drag to reorder. Reorder glides
            the other cards out of the way and auto-scrolls the page near the screen edges. */}
        <motion.div variants={fadeUp}>
          <Reorder.Group as="ul" axis="y" values={visible} onReorder={setExercises} className="flex flex-col gap-3">
            {/* initial={false}: the cards are there on the first render (data is loaded
                before the page mounts), so they don't play their enter animation while the
                page slides in. Adding/removing cards later still animates. */}
            <AnimatePresence initial={false} mode="popLayout">
              {visible.map((e) => (
                <LiveExerciseItem
                  key={e.exerciseId}
                  row={e}
                  exercise={exercisesById.get(e.exerciseId)!}
                  previous={previous.get(e.exerciseId) ?? NO_PREVIOUS}
                  collapsed={draggingId === e.exerciseId}
                  doomed={overTrash && draggingId === e.exerciseId}
                  noteOpen={noteFor?.exerciseId === e.exerciseId}
                  restOpen={restFor?.exerciseId === e.exerciseId}
                  onDragChange={onDragChange}
                  onDragMove={onDragMove}
                  onSetChange={onSetChange}
                  onToggleSet={onToggleSet}
                  onAddSet={onAddSet}
                  onRemoveSet={onRemoveSet}
                  onEditRest={openRest}
                  onEditNote={openNote}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>
        </motion.div>

        <AnimatePresence initial={false}>
          {visible.length === 0 && (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="rounded-3xl border border-dashed border-border px-4 py-6 text-center text-muted"
            >
              No exercises left. Add some from your library.
            </motion.p>
          )}
        </AnimatePresence>

        <motion.div variants={fadeUp} layout="position" transition={spring.smooth}>
          <Button variant="secondary" fullWidth onPress={() => setPickerOpen(true)}>
            <Plus />
            Add exercises
          </Button>
        </motion.div>

        {/* Far from everything else, so it can't be hit by accident; two taps to confirm.
            The bottom padding leaves room for the floating rest capsule. */}
        <motion.div
          variants={fadeUp}
          layout="position"
          transition={spring.smooth}
          className="mt-12 pb-[calc(env(safe-area-inset-bottom)+6rem)]"
        >
          <ConfirmDeleteButton label="Cancel workout" size="lg" onConfirm={cancel} className="w-full" />
        </motion.div>
      </motion.div>

      <ExercisePickerSheet isOpen={pickerOpen} onOpenChange={setPickerOpen} addedIds={addedIds} onAdd={addExercises} />

      {/* Floating bottom slot: a zero-height sticky box at the end of the page, so what's
          inside floats above the content without taking up space (the page keeps enough
          bottom padding for it). Undo sits above the rest capsule. */}
      <div className="pointer-events-none sticky bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-10 h-0">
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2">
          <UndoToast
            message={removed && { id: removed.id, text: exercisesById.get(removed.exercise.exerciseId)?.name ?? 'Exercise' }}
            onUndo={undoRemove}
          />
          <RestCapsule
            rest={rest}
            restOver={restOver}
            exerciseName={rest ? exercisesById.get(rest.exerciseId)?.name : undefined}
            hidden={keyboardOpen}
            onAdjust={adjustRest}
            onSkip={() => setRest(null)}
          />
        </div>
      </div>

      <AnimatePresence>
        {restFor && restRow && (
          <RestSheet
            key={restFor.key}
            layoutId={restLayoutId(restRow.exerciseId)}
            exerciseName={exercisesById.get(restRow.exerciseId)?.name ?? 'Exercise'}
            restSec={restRow.restSec}
            onChange={onRestChange}
            onClose={() => closeRest(restFor.key)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {noteFor && noteRow && (
          <NoteSheet
            key={noteFor.key}
            layoutId={noteLayoutId(noteRow.exerciseId)}
            exerciseName={exercisesById.get(noteRow.exerciseId)?.name ?? 'Exercise'}
            initialNote={noteRow.note ?? ''}
            onChange={(note) => onNoteChange(noteRow.exerciseId, note)}
            onClose={() => closeNote(noteFor.key)}
          />
        )}
      </AnimatePresence>

      <FinishDialog
        kind={dialog}
        openSets={openSets}
        openExercises={openExercises}
        onClose={() => setDialog(null)}
        onFinish={finish}
        onCancelWorkout={cancel}
      />
    </div>
  )
}

/** Time since the workout started. Its own component, so only this text re-renders every second. */
function ElapsedClock({ startedAt }: { startedAt: number }) {
  const now = useNow()
  return (
    <div className="flex items-center gap-1 text-sm font-semibold text-muted tabular-nums" aria-label="Elapsed time">
      <Clock aria-hidden className="size-3.5" />
      {formatElapsed(now - startedAt)}
    </div>
  )
}

/** Small blue countdown shown next to the clock while the keyboard hides the rest capsule. */
function MiniRest({ endsAt }: { endsAt: number }) {
  const now = useNow(250)
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      aria-label="Rest left"
      className="flex items-center gap-1 rounded-full bg-rest-soft px-2 text-xs leading-5 font-semibold text-rest-soft-foreground tabular-nums"
    >
      <Stopwatch aria-hidden className="size-3" />
      {formatDuration(Math.ceil(Math.max(0, endsAt - now) / 1000))}
    </motion.span>
  )
}

/** Enter/exit for exercise cards; `layout` (from Reorder.Item) glides the others into place. */
const cardVariants: Variants = {
  enter: { opacity: 0, scale: 0.96 },
  shown: { opacity: 1, scale: 1, transition: spring.smooth },
  // Cards only leave by being dropped on the trash: a quick shrink-and-fade, "swallowed".
  leave: { opacity: 0, scale: 0.6, transition: { duration: 0.18, ease: 'easeIn' } },
}

type LiveExerciseItemProps = {
  ref?: Ref<HTMLLIElement>
  row: LiveExercise
  exercise: Exercise
  previous: SetLog[]
  /** true while this card is being dragged: only its header is shown. */
  collapsed: boolean
  /** true while this card is held over the trash: it's tinted red. */
  doomed: boolean
  /** true while this exercise's note sheet is open. */
  noteOpen: boolean
  /** true while this exercise's rest sheet is open. */
  restOpen: boolean
  /** The dragged card's exercise id when a drag starts, null when the finger lifts. */
  onDragChange: (exerciseId: number | null) => void
  /** Finger position (viewport px) while this card is dragged. */
  onDragMove: (x: number, y: number) => void
  onSetChange: (exerciseId: number, key: number, patch: Partial<SessionSet>) => void
  onToggleSet: (exerciseId: number, key: number, completing: boolean, restSec: number) => void
  onAddSet: (exerciseId: number) => void
  onRemoveSet: (exerciseId: number, key: number) => void
  onEditRest: (exerciseId: number) => void
  onEditNote: (exerciseId: number) => void
}

/** Shared by an exercise's note button and the note sheet that grows out of it. */
const noteLayoutId = (exerciseId: number) => `live-note-${exerciseId}`
/** Shared by an exercise's rest pill and the rest sheet that grows out of it. */
const restLayoutId = (exerciseId: number) => `live-rest-${exerciseId}`

/**
 * One exercise card, draggable. The drag doesn't start on touch (that would fight with
 * scrolling the page); it starts after holding the card header, from the same pointer
 * that is already down, so the finger can move straight on without lifting.
 *
 * While dragged, the card shrinks to its header (a tall card full of sets is hard to move).
 * Only this card shrinks: the others stay where they are, so the finger stays on the card
 * it picked up. It shrinks in one go (the size change is animated by Reorder.Item's
 * `layout`), because motion then keeps the card under the finger; a gradual shrink would
 * let it drift away. When the finger lifts, it opens again — or, if it was dropped on the
 * trash (the header capsule), it's removed (see LiveWorkout).
 */
const LiveExerciseItem = memo(function LiveExerciseItem({
  ref,
  row,
  exercise,
  previous,
  collapsed,
  doomed,
  noteOpen,
  restOpen,
  onDragChange,
  onDragMove,
  onSetChange,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onEditRest,
  onEditNote,
}: LiveExerciseItemProps) {
  const controls = useDragControls()
  const longPress = useLongPress((_, event) => {
    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    onDragChange(row.exerciseId)
    controls.start(event)
    // Listen for the finger lifting rather than onDragEnd: a hold without any movement
    // never becomes a drag, so onDragEnd wouldn't fire and the card would stay small.
    const move = (e: PointerEvent) => onDragMove(e.clientX, e.clientY)
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      onDragChange(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  })

  const allDone = row.sets.length > 0 && row.sets.every((s) => s.completedAt != null)
  // The set list doesn't know the rest time; it's added here.
  const { exerciseId, restSec } = row
  const toggleSet = useCallback(
    (_: number, key: number, completing: boolean) => onToggleSet(exerciseId, key, completing, restSec),
    [onToggleSet, exerciseId, restSec],
  )

  return (
    <Reorder.Item
      // `ref` lets AnimatePresence's popLayout measure the card when it's removed.
      ref={ref}
      value={row}
      dragListener={false}
      dragControls={controls}
      variants={cardVariants}
      initial="enter"
      animate="shown"
      exit="leave"
      transition={spring.smooth}
      // Lifted look while dragging (the card is also raised above the others by Reorder).
      whileDrag={{ scale: 1.03, boxShadow: '0 16px 40px rgba(0,0,0,0.8)' }}
      // Radius set via style (not a class) so motion keeps the corners round while the size animates.
      style={{ borderRadius: 24 }}
      aria-label={exercise.name}
      className={`relative overflow-hidden px-3 transition-colors duration-200 ${
        doomed ? 'bg-[color-mix(in_oklab,var(--danger)_25%,var(--surface))]' : 'bg-surface'
      }`}
    >
      {/* layout="position": keeps the header undistorted while the card's size animates.
          select-none + no touch callout: holding the header must not select text or open the browser menu. */}
      <motion.header
        layout="position"
        {...longPress}
        className="flex items-center gap-2 px-1 py-4 select-none [-webkit-touch-callout:none]"
      >
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-medium">{exercise.name}</h2>
          <div className="mt-0.5 text-sm text-muted">{exercise.equipment}</div>
        </div>
        <NoteButton layoutId={noteLayoutId(row.exerciseId)} hidden={noteOpen} onPress={() => onEditNote(row.exerciseId)} />
        <RestPill
          layoutId={restLayoutId(row.exerciseId)}
          restSec={row.restSec}
          hidden={restOpen}
          onPress={() => onEditRest(row.exerciseId)}
        />
        {/* All sets done: a green check pops in next to the name. */}
        {allDone && (
          <motion.span
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
          >
            <Check aria-label="All sets done" className="size-4" />
          </motion.span>
        )}
      </motion.header>

      {!collapsed && (
        // Fades back in while the card grows again after a drag.
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.1 } }}
          className="-mt-1 flex flex-col gap-2 pb-3"
        >
          <LiveSetList
            exerciseId={row.exerciseId}
            tracking={exercise.tracking ?? 'reps'}
            sets={row.sets}
            previous={previous}
            onSetChange={onSetChange}
            onToggleSet={toggleSet}
            onRemoveSet={onRemoveSet}
          />
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onPress={() => onAddSet(row.exerciseId)}
            isDisabled={row.sets.length >= MAX_SETS}
          >
            <Plus />
            Add set
          </Button>
        </motion.div>
      )}
    </Reorder.Item>
  )
})

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * Asked on Finish when something isn't done:
 * - 'unfinished': some sets aren't completed (they won't be saved);
 * - 'empty': nothing is completed, so there's nothing to save — offer to cancel instead.
 */
function FinishDialog({
  kind,
  openSets,
  openExercises,
  onClose,
  onFinish,
  onCancelWorkout,
}: {
  kind: 'unfinished' | 'empty' | null
  openSets: number
  openExercises: number
  onClose: () => void
  onFinish: () => void
  onCancelWorkout: () => void
}) {
  // Keep the last content while the dialog animates out (kind turns null on close).
  const [shown, setShown] = useState(kind)
  if (kind != null && kind !== shown) setShown(kind)

  return (
    // Opaque (not "blur") backdrop: blurring the whole page is expensive on phones.
    <AlertDialog.Backdrop variant="opaque" isOpen={kind != null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Container placement="center">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Heading>{shown === 'empty' ? 'Nothing to save' : 'Finish workout?'}</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            {shown === 'empty' ? (
              <p>No sets are completed yet. Cancel this workout instead?</p>
            ) : (
              <p>
                <strong>{plural(openSets, 'set')}</strong> in <strong>{plural(openExercises, 'exercise')}</strong>{' '}
                {openSets === 1 ? "isn't" : "aren't"} completed. Unfinished sets won't be saved.
              </p>
            )}
          </AlertDialog.Body>
          <AlertDialog.Footer>
            <Button variant="secondary" onPress={onClose}>
              Keep going
            </Button>
            {shown === 'empty' ? (
              <Button variant="danger" onPress={onCancelWorkout}>
                Cancel workout
              </Button>
            ) : (
              <Button onPress={onFinish}>Finish</Button>
            )}
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  )
}

function NoWorkout() {
  const navigate = useNavigate()
  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col items-center">
      <EmptyState Icon={LayoutList} title="No workout in progress" description="Start one from your workouts." />
      <motion.div variants={fadeUp}>
        <Button variant="secondary" onPress={() => navigate('/workouts', { replace: true })}>
          Back to workouts
        </Button>
      </motion.div>
    </motion.div>
  )
}
