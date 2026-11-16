import { ChevronDown, Clock, ListCheck, PencilToSquare, WeightHanging } from '@gravity-ui/icons'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import type { Exercise, Session, SessionSet } from '../db/types'
import { formatDuration, formatMinutes, formatNumber, formatSetResult } from '../lib/format'
import { bestSet, isTimeSet, sessionTotals, setVolume, totalDuration, workingSets } from '../lib/sessionStats'
import { setLabels } from '../lib/setNumbers'
import { spring } from '../lib/motion'

/** Duration · Sets · Volume tiles. `countUp`: the numbers count up from 0 (the summary right after Finish). */
export function StatTiles({ session, countUp = false }: { session: Session; countUp?: boolean }) {
  const { durationMs, sets, volume } = sessionTotals(session)
  return (
    <div className="grid grid-cols-3 gap-2">
      <StatTile Icon={Clock} label="Duration">
        {formatMinutes(durationMs)}
      </StatTile>
      <StatTile Icon={ListCheck} label="Sets">
        {countUp ? <CountUp value={sets} /> : formatNumber(sets)}
      </StatTile>
      <StatTile Icon={WeightHanging} label="Volume" unit="kg">
        {countUp ? <CountUp value={volume} /> : formatNumber(volume)}
      </StatTile>
    </div>
  )
}

function StatTile({
  Icon,
  label,
  unit,
  children,
}: {
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  unit?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl bg-surface p-4">
      <Icon aria-hidden className="size-4 text-muted" />
      <div className="mt-1 text-xl leading-tight font-bold tabular-nums">
        {children}
        {unit && <span className="ml-1 text-sm font-semibold text-muted">{unit}</span>}
      </div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  )
}

/** A number that counts up from 0 when it appears (straight to the value with reduced motion). */
function CountUp({ value }: { value: number }) {
  const reduceMotion = useReducedMotion()
  const count = useMotionValue(reduceMotion ? value : 0)
  const text = useTransform(count, (v) => formatNumber(Math.round(v * 10) / 10))

  useEffect(() => {
    // The imperative animate() doesn't follow MotionConfig, so reduced motion is handled here.
    if (reduceMotion) {
      count.set(value)
      return
    }
    const controls = animate(count, value, { duration: 1, ease: 'easeOut', delay: 0.5 })
    return () => controls.stop()
  }, [count, value, reduceMotion])

  return <motion.span>{text}</motion.span>
}

/**
 * One exercise of a finished workout: name, "3 sets · 1,920 kg" (or the total time for a
 * time exercise, "3 sets · 2:45") and the best set (working sets only). Tap to open every
 * set (kg × reps or time, RIR), warm-ups as an amber "W"; the best one is marked.
 * `note` (history only): an amber pencil next to the name, the note itself under the sets.
 * An exercise without a completed set (`sets: []`, see finishSession) is a quiet "Not done"
 * row: muted name, no best set, and it only opens when there's a note to show.
 */
export function ExerciseSummaryRow({
  exercise,
  sets,
  note,
}: {
  exercise: Exercise | undefined
  sets: SessionSet[]
  note?: string
}) {
  const [open, setOpen] = useState(false)
  const best = bestSet(sets)
  const working = workingSets(sets)
  const volume = working.reduce((sum, s) => sum + setVolume(s), 0)
  const labels = setLabels(sets)
  // A time exercise (e.g. Plank) shows its total time instead of a volume.
  const timed = sets.some(isTimeSet)
  const notDone = sets.length === 0
  // A "Not done" row has nothing to open unless it carries a note.
  const canOpen = !notDone || !!note

  return (
    <li className="rounded-3xl bg-surface">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={!canOpen}
        aria-expanded={canOpen ? open : undefined}
        className="flex w-full items-center gap-3 rounded-3xl p-4 text-left transition-transform duration-150 enabled:active:scale-[0.98]"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`truncate font-medium ${notDone ? 'text-muted' : ''}`}>
              {exercise?.name ?? 'Deleted exercise'}
            </span>
            {note && <PencilToSquare aria-label="Has a note" className="size-3.5 shrink-0 text-warning" />}
          </div>
          <div className="mt-0.5 text-sm text-muted">
            {notDone ? (
              'Not done'
            ) : (
              <>
                {working.length} {working.length === 1 ? 'set' : 'sets'} ·{' '}
                {timed ? formatDuration(totalDuration(working)) : `${formatNumber(volume)} kg`}
              </>
            )}
          </div>
        </div>
        {best && (
          <div className="shrink-0 text-right">
            <div className="text-xs text-muted">Best set</div>
            <div className="font-semibold tabular-nums">{formatSetResult(best)}</div>
          </div>
        )}
        {canOpen && (
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring.snappy} className="flex shrink-0 text-muted">
            <ChevronDown aria-hidden className="size-4" />
          </motion.span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="sets"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: spring.smooth }}
            exit={{ height: 0, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.1 } } }}
            // Clip while the height animates.
            className="overflow-hidden"
          >
            {!notDone && (
              <ol className="flex flex-col gap-1 px-4 pb-4">
                {sets.map((s, i) => (
                  <li
                    key={i}
                    className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 rounded-2xl bg-surface-secondary px-3 py-2 text-sm tabular-nums"
                  >
                    <span className={`font-semibold ${s.warmup ? 'text-warning-soft-foreground' : 'text-muted'}`}>
                      {labels[i]}
                    </span>
                    <span className="font-semibold">
                      {formatSetResult(s)}
                      {s === best && working.length > 1 && (
                        <span className="ml-2 text-xs font-semibold text-accent-soft-foreground">Best</span>
                      )}
                    </span>
                    <span className="text-muted">{s.rir != null ? `RIR ${s.rir}` : ''}</span>
                  </li>
                ))}
              </ol>
            )}
            {note && (
              // Same amber look as the note button and sheet of the live workout.
              <p className="mx-4 mb-4 -mt-2 flex gap-2 rounded-2xl bg-[color-mix(in_oklab,var(--warning)_18%,var(--surface))] px-3 py-2 text-sm break-words whitespace-pre-wrap ring-1 ring-warning ring-inset">
                <PencilToSquare aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">{note}</span>
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}
