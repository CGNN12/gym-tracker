import { Check, ChevronLeft, Clock, LayoutList } from '@gravity-ui/icons'
import { AlertDialog, Button } from '@heroui/react'
import { motion } from 'motion/react'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { EmptyState } from '../components/EmptyState'
import { FinishButton } from '../components/FinishButton'
import { LiveSetList } from '../components/LiveSetList'
import { db } from '../db/db'
import {
  cancelSession,
  finishSession,
  getActiveSession,
  getPreviousSets,
  isSetReady,
  saveSessionExercises,
} from '../db/sessions'
import type { Exercise, Session, SessionExercise, SessionSet, SetLog } from '../db/types'
import { formatElapsed } from '../lib/format'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useNow } from '../lib/useNow'

interface LiveData {
  session: Session
  exercisesById: Map<number, Exercise>
  previous: Map<number, SetLog[]>
}

/** Stable empty list, so memoized set lists don't re-render for exercises never done before. */
const NO_PREVIOUS: SetLog[] = []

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
  const { session, exercisesById, previous } = data
  const navigate = useNavigate()
  const location = useLocation()
  const [exercises, setExercises] = useState(session.exercises)
  const [dialog, setDialog] = useState<'unfinished' | 'empty' | null>(null)

  // ---- Saving: every change goes to the database right away -------------------------------
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    saveSessionExercises(session.id!, exercises)
  }, [session.id, exercises])

  // ---- Leaving ---------------------------------------------------------------------------
  // Opened from the Workouts list → step back in history; opened directly (reload) → replace.
  const [openedDirectly] = useState(location.key === 'default')
  function leave() {
    if (openedDirectly) navigate('/workouts', { replace: true })
    else navigate(-1)
  }

  // ---- Editing sets (stable callbacks, so only the changed exercise re-renders) ------------
  const updateSet = useCallback(
    (exerciseId: number, index: number, update: (set: SessionSet) => SessionSet) =>
      setExercises((prev) =>
        prev.map((e) =>
          e.exerciseId === exerciseId ? { ...e, sets: e.sets.map((s, i) => (i === index ? update(s) : s)) } : e,
        ),
      ),
    [],
  )

  const onSetChange = useCallback(
    (exerciseId: number, index: number, patch: Partial<SessionSet>) =>
      updateSet(exerciseId, index, (s) => {
        const next = { ...s, ...patch }
        // Clearing kg or reps of a completed set un-completes it (its tick disappears).
        return isSetReady(next) ? next : { ...next, completedAt: null }
      }),
    [updateSet],
  )

  const onToggleSet = useCallback(
    (exerciseId: number, index: number) =>
      updateSet(exerciseId, index, (s) => {
        if (s.completedAt == null) navigator.vibrate?.(10) // a short tick, where supported
        return { ...s, completedAt: s.completedAt == null ? Date.now() : null }
      }),
    [updateSet],
  )

  // ---- Finish / cancel --------------------------------------------------------------------
  const visible = exercises.filter((e) => exercisesById.has(e.exerciseId))
  const allSets = visible.flatMap((e) => e.sets)
  const doneCount = allSets.filter((s) => s.completedAt != null).length
  const openSets = allSets.length - doneCount
  const openExercises = visible.filter((e) => e.sets.some((s) => s.completedAt == null)).length

  async function finish() {
    await finishSession(session.id!, visible)
    leave()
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
          initial={{ y: -16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ ...spring.smooth, delay: 0.1 }}
          className="relative flex items-center gap-1 rounded-full border border-white/10 bg-surface p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
        >
          <Button isIconOnly variant="ghost" onPress={leave} aria-label="Back to workouts" className="rounded-full">
            <ChevronLeft />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg leading-tight font-semibold">{session.workoutName}</h1>
            <ElapsedClock startedAt={session.startedAt} />
          </div>
          <FinishButton
            progress={allSets.length === 0 ? 0 : doneCount / allSets.length}
            progressLabel={`${doneCount} of ${allSets.length} sets done`}
            onPress={onFinishPress}
          />
        </motion.div>
      </header>

      <motion.div variants={stagger(0.06, 0.05)} initial="hidden" animate="show" className="mt-4 flex flex-col gap-3">
        {visible.map((e) => (
          <motion.div key={e.exerciseId} variants={fadeUp}>
            <LiveExerciseCard
              row={e}
              exercise={exercisesById.get(e.exerciseId)!}
              previous={previous.get(e.exerciseId) ?? NO_PREVIOUS}
              onSetChange={onSetChange}
              onToggleSet={onToggleSet}
            />
          </motion.div>
        ))}

        {/* Far from everything else, so it can't be hit by accident; two taps to confirm. */}
        <motion.div variants={fadeUp} className="mt-12 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
          <ConfirmDeleteButton label="Cancel workout" size="lg" onConfirm={cancel} className="w-full" />
        </motion.div>
      </motion.div>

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

const LiveExerciseCard = memo(function LiveExerciseCard({
  row,
  exercise,
  previous,
  onSetChange,
  onToggleSet,
}: {
  row: SessionExercise
  exercise: Exercise
  previous: SetLog[]
  onSetChange: (exerciseId: number, index: number, patch: Partial<SessionSet>) => void
  onToggleSet: (exerciseId: number, index: number) => void
}) {
  const allDone = row.sets.length > 0 && row.sets.every((s) => s.completedAt != null)

  return (
    <section aria-label={exercise.name} className="rounded-3xl bg-surface px-3 pt-4 pb-3">
      <header className="flex items-start gap-2 px-1 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-medium">{exercise.name}</h2>
          <div className="mt-0.5 text-sm text-muted">{exercise.equipment}</div>
        </div>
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
      </header>
      <LiveSetList
        exerciseId={row.exerciseId}
        sets={row.sets}
        previous={previous}
        onSetChange={onSetChange}
        onToggleSet={onToggleSet}
      />
    </section>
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
