import { Check, LayoutList } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion, useReducedMotion } from 'motion/react'
import { useNavigate, useParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { ExerciseSummaryRow, StatTiles } from '../components/WorkoutStats'
import { db } from '../db/db'
import { fadeUp, spring, stagger } from '../lib/motion'

/**
 * /workouts/summary/:sessionId — shown right after Finish (it replaces the workout screen
 * in the history, so Back goes to where the workout was opened from).
 *
 * A finished session only keeps its completed sets (see finishSession), so everything here
 * is what was actually done: duration, sets, total volume and each exercise's best set
 * (tap an exercise for all its sets). Exercises without a completed set are listed too, as
 * "Not done".
 */
export function WorkoutSummaryPage() {
  const { sessionId } = useParams()
  const id = Number(sessionId)

  // The session and the exercise names together, so the page is built in one go.
  const data = useLiveQuery(async () => {
    const [session, exercises] = await Promise.all([
      Number.isInteger(id) ? db.sessions.get(id) : undefined,
      db.exercises.toArray(),
    ])
    return { session, exercisesById: new Map(exercises.map((e) => [e.id!, e])) }
  }, [id])

  if (!data) return null // loading: IndexedDB answers within a frame or two
  const { session, exercisesById } = data
  if (!session || session.finishedAt == null) return <NotFound />

  const exercises = session.exercises
  const date = new Date(session.startedAt).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  return (
    <motion.div variants={stagger(0.07, 0.35)} initial="hidden" animate="show" className="flex min-h-full flex-col gap-6">
      <Celebration name={session.workoutName} date={date} />

      <motion.div variants={fadeUp}>
        <StatTiles session={session} countUp />
      </motion.div>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Exercises · {exercises.length}</h2>
        <ul className="flex flex-col gap-2">
          {exercises.map((e) => (
            <ExerciseSummaryRow key={e.exerciseId} exercise={exercisesById.get(e.exerciseId)} sets={e.sets} />
          ))}
        </ul>
      </motion.section>

      <DoneBar />
    </motion.div>
  )
}

/** Burst of dots around the check: 12 dots fly out and fade. Green and white only (blue means rest). */
const BURST = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2
  const distance = i % 2 === 0 ? 64 : 52
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, green: i % 3 !== 2 }
})

/** The top of the page: a green check that pops in with a burst, the title and the workout. */
function Celebration({ name, date }: { name: string; date: string }) {
  const reduceMotion = useReducedMotion()
  return (
    <header className="flex flex-col items-center gap-4 pt-6 text-center">
      <div className="relative flex size-24 items-center justify-center">
        {!reduceMotion &&
          BURST.map((dot, i) => (
            <motion.span
              key={i}
              aria-hidden
              initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
              animate={{ x: dot.x, y: dot.y, scale: [0, 1, 0.6], opacity: [1, 1, 0] }}
              transition={{ duration: 0.8, delay: 0.25, ease: 'easeOut' }}
              className={`absolute size-2 rounded-full ${dot.green ? 'bg-accent' : 'bg-foreground'}`}
            />
          ))}
        <motion.div
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...spring.bouncy, delay: 0.15 }}
          className="flex size-20 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-[0_0_48px_rgba(34,197,94,0.35)]"
        >
          <Check aria-hidden className="size-10" />
        </motion.div>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring.smooth, delay: 0.3 }}
      >
        <h1 className="text-3xl font-bold tracking-tight">Workout complete</h1>
        <p className="mt-1 text-muted">
          <span className="font-semibold text-foreground">{name}</span> · {date}
        </p>
      </motion.div>
    </header>
  )
}

/**
 * Bottom action bar, like the template editor's Save: it stays at the bottom of the screen
 * on a solid black background, and the gradient above it lets content fade out as it
 * scrolls underneath. Done goes to the Workouts tab.
 */
function DoneBar() {
  const navigate = useNavigate()
  return (
    <motion.div
      variants={fadeUp}
      className="sticky bottom-0 z-10 -mx-4 mt-auto bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-linear-to-t from-background to-transparent" />
      <Button fullWidth size="lg" onPress={() => navigate('/workouts', { replace: true })}>
        Done
      </Button>
    </motion.div>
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
