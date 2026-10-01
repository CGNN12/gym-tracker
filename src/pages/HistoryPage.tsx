import { ClockArrowRotateLeft, Clock, ListCheck, WeightHanging } from '@gravity-ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { memo, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CardMenu } from '../components/CardMenu'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { db } from '../db/db'
import { deleteSession } from '../db/sessions'
import type { Exercise, Session } from '../db/types'
import { FIRST_PAINT_ROWS, useWarmUp } from '../lib/exerciseList'
import { formatMinutes, formatNumber } from '../lib/format'
import { fadeUp, stagger } from '../lib/motion'
import { sessionTotals } from '../lib/sessionStats'
import { useLongPress } from '../lib/useLongPress'

/** Card enter (staggered, from the list's own `stagger`) and exit (after a delete). */
const cardVariants: Variants = {
  ...fadeUp,
  exit: { opacity: 0, scale: 0.94, transition: { duration: 0.2 } },
}

interface MonthGroup {
  /** e.g. "October 2026" */
  label: string
  sessions: Session[]
}

/** Groups sessions (already newest first) by calendar month, keeping at most `limit` sessions. */
function groupByMonth(sessions: Session[], limit: number): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const s of sessions.slice(0, limit)) {
    const label = new Date(s.startedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    const last = groups.at(-1)
    if (last?.label === label) last.sessions.push(s)
    else groups.push({ label, sessions: [s] })
  }
  return groups
}

/** The long-pressed card and where it was on screen at that moment. */
interface MenuState {
  session: Session
  rect: DOMRect
}

/**
 * History tab: every finished workout, newest first, grouped by month. Tap a card for its
 * details; hold it to delete it (its logged sets go too, so "Previous" falls back to the
 * workout before).
 */
export function HistoryPage() {
  const navigate = useNavigate()
  // Finished workouts and the exercise names together, so the list is built in one go.
  const data = useLiveQuery(async () => {
    const [sessions, exercises] = await Promise.all([
      db.sessions
        .orderBy('startedAt')
        .reverse()
        .filter((s) => s.finishedAt != null)
        .toArray(),
      db.exercises.toArray(),
    ])
    return { sessions, exercisesById: new Map(exercises.map((e) => [e.id!, e])) }
  })
  const [menu, setMenu] = useState<MenuState | null>(null)

  // The history only grows: draw the first cards while the page slides in, the rest a
  // moment later (see useWarmUp).
  const warm = useWarmUp()
  const groups = useMemo(
    () => groupByMonth(data?.sessions ?? [], warm ? Infinity : FIRST_PAINT_ROWS),
    [data?.sessions, warm],
  )

  return (
    <Page title="History">
      {data && data.sessions.length === 0 && (
        <EmptyState
          Icon={ClockArrowRotateLeft}
          title="No sessions yet"
          description="Finished workouts will show up here with every set you logged."
        />
      )}

      {data && data.sessions.length > 0 && (
        // Its own stagger: the list mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {groups.map((group) => (
              <motion.section key={group.label} layout="position" variants={cardVariants} exit="exit" className="flex flex-col gap-3">
                <h2 className="pt-2 text-xs font-semibold tracking-wider text-muted uppercase">{group.label}</h2>
                <ul className="flex flex-col gap-3">
                  <AnimatePresence initial={false}>
                    {group.sessions.map((s) => (
                      <motion.li key={s.id} layout="position" variants={cardVariants} exit="exit">
                        <HistoryCard
                          session={s}
                          exercisesById={data.exercisesById}
                          lifted={menu?.session.id === s.id}
                          onOpen={navigate}
                          onLongPress={setMenu}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </motion.section>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <AnimatePresence>
        {menu && data && (
          <CardMenu
            key={menu.session.id}
            rect={menu.rect}
            label={`${menu.session.workoutName} options`}
            onClose={() => setMenu(null)}
            onDelete={async () => {
              await deleteSession(menu.session.id!)
              setMenu(null)
            }}
          >
            <HistoryCardContent session={menu.session} exercisesById={data.exercisesById} />
          </CardMenu>
        )}
      </AnimatePresence>
    </Page>
  )
}

const HistoryCard = memo(function HistoryCard({
  session,
  exercisesById,
  lifted,
  onOpen,
  onLongPress,
}: {
  session: Session
  exercisesById: Map<number, Exercise>
  lifted: boolean
  onOpen: (path: string) => void
  onLongPress: (menu: MenuState) => void
}) {
  const cardRef = useRef<HTMLButtonElement>(null)
  const longPress = useLongPress(() => {
    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    onLongPress({ session, rect: cardRef.current!.getBoundingClientRect() })
  })

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onOpen(`/history/${session.id}`)}
      {...longPress}
      // select-none + no touch callout: holding the card must not select text or open the browser menu.
      className={`w-full rounded-3xl border border-white/10 bg-surface text-left transition-transform duration-150 select-none [-webkit-touch-callout:none] active:scale-[0.98] ${
        lifted ? 'invisible' : ''
      }`}
    >
      <HistoryCardContent session={session} exercisesById={exercisesById} />
    </button>
  )
})

/** How many exercise names a card lists before "+N". */
const NAMES_SHOWN = 2

function HistoryCardContent({ session, exercisesById }: { session: Session; exercisesById: Map<number, Exercise> }) {
  const { durationMs, sets, volume } = sessionTotals(session)
  const date = new Date(session.startedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const names = session.exercises.map((e) => exercisesById.get(e.exerciseId)?.name ?? 'Deleted exercise')
  const more = names.length - NAMES_SHOWN

  return (
    <div className="flex flex-col gap-2 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <div className="truncate text-lg font-semibold">{session.workoutName}</div>
        <div className="shrink-0 text-sm text-muted">{date}</div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted tabular-nums">
        <span className="flex items-center gap-1.5">
          <Clock aria-hidden className="size-3.5" />
          {formatMinutes(durationMs)}
        </span>
        <span className="flex items-center gap-1.5">
          <ListCheck aria-hidden className="size-3.5" />
          {sets} {sets === 1 ? 'set' : 'sets'}
        </span>
        <span className="flex items-center gap-1.5">
          <WeightHanging aria-hidden className="size-3.5" />
          {formatNumber(volume)} kg
        </span>
      </div>
      {names.length > 0 && (
        <div className="truncate text-sm">
          {names.slice(0, NAMES_SHOWN).join(', ')}
          {more > 0 && <span className="text-muted"> +{more}</span>}
        </div>
      )}
    </div>
  )
}
