import { Check, ChevronLeft, ClockArrowRotateLeft, Copy, CopyXmark } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { ExerciseSummaryRow, StatTiles } from '../components/WorkoutStats'
import { db } from '../db/db'
import { fadeUp, pressScale, spring, stagger } from '../lib/motion'
import { copyText, workoutText } from '../lib/workoutText'

/**
 * /history/:sessionId — one finished workout: when, how long, totals and every exercise
 * (tap one to see all its sets). Read-only; deleting is done from the list (hold a card).
 */
export function HistoryDetailPage() {
  const { sessionId } = useParams()
  const id = Number(sessionId)
  const navigate = useNavigate()
  const location = useLocation()

  // The session and the exercise names together, so the page is built in one go.
  const data = useLiveQuery(async () => {
    const [session, exercises] = await Promise.all([
      Number.isInteger(id) ? db.sessions.get(id) : undefined,
      db.exercises.toArray(),
    ])
    return { session, exercisesById: new Map(exercises.map((e) => [e.id!, e])) }
  }, [id])

  // Opened from the list → step back in history; opened directly (reload) → replace.
  const [openedDirectly] = useState(location.key === 'default')
  function goBack() {
    if (openedDirectly) navigate('/history', { replace: true })
    else navigate(-1)
  }

  // Copy button feedback: a check (or a cross) for a moment, then back to the copy icon.
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (copyState === 'idle') return
    const t = setTimeout(() => setCopyState('idle'), 1800)
    return () => clearTimeout(t)
  }, [copyState])

  if (!data) return null // loading: IndexedDB answers within a frame or two
  const { session, exercisesById } = data

  if (!session || session.finishedAt == null) {
    return (
      <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col items-center">
        <EmptyState Icon={ClockArrowRotateLeft} title="Workout not found" description="It may have been deleted." />
        <motion.div variants={fadeUp}>
          <Button variant="secondary" onPress={() => navigate('/history', { replace: true })}>
            Back to history
          </Button>
        </motion.div>
      </motion.div>
    )
  }

  const finished = session // narrowed, for the copy handler below
  const started = new Date(session.startedAt)
  const date = started.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
  const time = started.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  async function copy() {
    const ok = await copyText(workoutText(finished, exercisesById))
    setCopyState(ok ? 'copied' : 'failed')
    if (ok) navigator.vibrate?.(15)
  }

  return (
    // No bottom bar on this page, so it brings its own bottom space (pages below a tab get none).
    <motion.div
      variants={stagger(0.06, 0.05)}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]"
    >
      <header className="flex flex-col items-start gap-2">
        <Button variant="ghost" size="sm" onPress={goBack} className="-ml-3">
          <ChevronLeft />
          History
        </Button>
        <div className="flex w-full items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight">{session.workoutName}</h1>
            <p className="mt-1 text-muted">
              {date} · {time}
            </p>
          </div>
          <motion.button
            type="button"
            onClick={copy}
            whileTap={{ scale: pressScale }}
            aria-label="Copy workout as text"
            className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-surface"
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={copyState}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.4, opacity: 0 }}
                transition={spring.snappy}
                className={`flex ${
                  copyState === 'copied'
                    ? 'text-accent-soft-foreground'
                    : copyState === 'failed'
                      ? 'text-danger-soft-foreground'
                      : 'text-foreground'
                }`}
              >
                {copyState === 'copied' ? (
                  <Check aria-hidden className="size-5" />
                ) : copyState === 'failed' ? (
                  <CopyXmark aria-hidden className="size-5" />
                ) : (
                  <Copy aria-hidden className="size-5" />
                )}
              </motion.span>
            </AnimatePresence>
            <span role="status" className="sr-only">
              {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? "Couldn't copy" : ''}
            </span>
          </motion.button>
        </div>
      </header>

      <motion.div variants={fadeUp}>
        <StatTiles session={session} />
      </motion.div>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Exercises · {session.exercises.length}</h2>
        <ul className="flex flex-col gap-2">
          {session.exercises.map((e) => (
            <ExerciseSummaryRow
              key={e.exerciseId}
              exercise={exercisesById.get(e.exerciseId)}
              sets={e.sets}
              note={e.note}
            />
          ))}
        </ul>
      </motion.section>
    </motion.div>
  )
}
