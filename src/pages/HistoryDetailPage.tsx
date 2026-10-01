import { ChevronLeft, ClockArrowRotateLeft } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { ExerciseSummaryRow, StatTiles } from '../components/WorkoutStats'
import { db } from '../db/db'
import { fadeUp, stagger } from '../lib/motion'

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

  const started = new Date(session.startedAt)
  const date = started.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
  const time = started.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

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
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{session.workoutName}</h1>
          <p className="mt-1 text-muted">
            {date} · {time}
          </p>
        </div>
      </header>

      <motion.div variants={fadeUp}>
        <StatTiles session={session} />
      </motion.div>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Exercises · {session.exercises.length}</h2>
        <ul className="flex flex-col gap-2">
          {session.exercises.map((e) => (
            <ExerciseSummaryRow key={e.exerciseId} exercise={exercisesById.get(e.exerciseId)} sets={e.sets} />
          ))}
        </ul>
      </motion.section>
    </motion.div>
  )
}
