import { Check } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useState } from 'react'
import { isSetReady, MAX_RIR } from '../db/sessions'
import type { SessionSet, SetLog, Tracking } from '../db/types'
import { MAX_REPS, MAX_WEIGHT_KG } from '../db/workouts'
import { formatDuration, formatSet } from '../lib/format'
import { pressScale, spring } from '../lib/motion'
import { matchPrevious, setLabels, setName, type SetLabel } from '../lib/setNumbers'
import { SetNumber } from './SetNumber'
import { DurationCell, NumberCell, SwipeToDelete } from './SetList'

/** A set on the workout screen. `key` is only for React/animations and is never saved. */
export type LiveSet = SessionSet & { key: number }

/** SET | PREVIOUS | KG | REPS | RIR | ✓ — shared by the header and every row so the columns line up. */
const COLUMNS = 'grid grid-cols-[1.5rem_minmax(0,1fr)_3.75rem_3.25rem_2.75rem_2.5rem] items-center gap-1.5'
/** SET | PREVIOUS | TIME | ✓ — for time exercises (e.g. Plank). */
const TIME_COLUMNS = 'grid grid-cols-[1.5rem_minmax(0,1fr)_6rem_2.5rem] items-center gap-1.5'

interface LiveSetListProps {
  exerciseId: number
  /** 'time' = SET | PREVIOUS | TIME | ✓ rows instead of kg, reps and RIR. */
  tracking: Tracking
  sets: LiveSet[]
  /** Last time's sets of this exercise, in order (empty if never done). */
  previous: SetLog[]
  onSetChange: (exerciseId: number, key: number, patch: Partial<SessionSet>) => void
  onToggleSet: (exerciseId: number, key: number, completing: boolean) => void
  onRemoveSet: (exerciseId: number, key: number) => void
}

/**
 * The sets of one exercise during a workout. Template targets show as placeholders; the
 * tick appears once kg and reps (or the time) are filled, and one tap on it completes the set. Swipe a
 * row to the left to delete it (the last remaining set can't be deleted). Tap a set's
 * number to make it a warm-up ("W") or back.
 */
export const LiveSetList = memo(function LiveSetList({
  exerciseId,
  tracking,
  sets,
  previous,
  onSetChange,
  onToggleSet,
  onRemoveSet,
}: LiveSetListProps) {
  const canDelete = sets.length > 1
  const labels = setLabels(sets)
  // Warm-ups are matched with last time's warm-ups, working sets with working sets.
  const previousBySet = matchPrevious(sets, previous)
  const columns = tracking === 'time' ? TIME_COLUMNS : COLUMNS

  return (
    <div className="flex flex-col">
      <div className={`${columns} px-1 pb-1 text-xs font-semibold tracking-wider text-muted uppercase`}>
        <span className="text-center">Set</span>
        <span className="text-center">Previous</span>
        {tracking === 'time' ? (
          <span className="text-center">Time</span>
        ) : (
          <>
            <span className="text-center">kg</span>
            <span className="text-center">Reps</span>
            <span className="text-center">RIR</span>
          </>
        )}
        <span className="sr-only">Done</span>
      </div>

      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {sets.map((set, i) => (
            <motion.li
              key={set.key}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto', transition: spring.smooth }}
              exit={{ opacity: 0, height: 0, transition: { ...spring.smooth, opacity: { duration: 0.1 } } }}
              className="overflow-hidden"
            >
              <LiveSetRow
                label={labels[i]}
                set={set}
                tracking={tracking}
                columns={columns}
                previous={previousBySet[i]}
                canDelete={canDelete}
                onChange={(patch) => onSetChange(exerciseId, set.key, patch)}
                onToggle={() => onToggleSet(exerciseId, set.key, set.completedAt == null)}
                onDelete={() => onRemoveSet(exerciseId, set.key)}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  )
})

function LiveSetRow({
  label,
  set,
  tracking,
  columns,
  previous,
  canDelete,
  onChange,
  onToggle,
  onDelete,
}: {
  label: SetLabel
  set: SessionSet
  tracking: Tracking
  columns: string
  previous: SetLog | undefined
  canDelete: boolean
  onChange: (patch: Partial<SessionSet>) => void
  onToggle: () => void
  onDelete: () => void
}) {
  // The number fields keep their own text, so copying "Previous" into them remounts
  // them with the new values (a new key), see NumberCell.
  const [filled, setFilled] = useState(0)
  const ready = isSetReady(set)
  const done = set.completedAt != null
  const name = setName(label)

  // Last time's set, only if it's the same kind (a time set for a time exercise, and so on).
  const timed = tracking === 'time'
  const prev = previous && (previous.durationSec != null) === timed ? previous : undefined

  function copyPrevious() {
    if (!prev) return
    onChange(timed ? { durationSec: prev.durationSec } : { weightKg: prev.weightKg, reps: prev.reps })
    setFilled((f) => f + 1)
  }

  const placeholder = (v: number | null) => (v == null ? '–' : String(v))

  return (
    <SwipeToDelete
      canDelete={canDelete}
      onDelete={onDelete}
      // Opaque backgrounds (the red delete area sits behind the row): the card's surface,
      // or a solid green-tinted surface for a completed set.
      className={`${columns} rounded-2xl px-1 py-1 transition-colors duration-300 ${
        done ? 'bg-[color-mix(in_oklab,var(--accent)_15%,var(--surface))]' : 'bg-surface'
      }`}
    >
      <SetNumber label={label} done={done} onToggle={() => onChange({ warmup: !set.warmup })} />

      {prev ? (
        <button
          type="button"
          onClick={copyPrevious}
          aria-label={
            timed
              ? `${name}: use last time's ${formatDuration(prev.durationSec!)}`
              : `${name}: use last time's ${prev.weightKg} kg for ${prev.reps} reps`
          }
          className="h-10 truncate rounded-xl text-center text-sm text-muted tabular-nums transition-transform duration-150 active:scale-95"
        >
          {timed ? formatDuration(prev.durationSec!) : formatSet(prev.weightKg, prev.reps)}
        </button>
      ) : (
        <span aria-label="No previous set" className="text-center text-sm text-muted">
          –
        </span>
      )}

      {timed ? (
        <DurationCell
          key={`time-${filled}`}
          label={`${name} duration`}
          value={set.durationSec ?? null}
          onChange={(durationSec) => onChange({ durationSec: durationSec ?? undefined })}
          placeholder={set.target.durationSec != null ? formatDuration(set.target.durationSec) : '–'}
          className="w-full"
        />
      ) : (
        <>
          <NumberCell
            key={`kg-${filled}`}
            label={`${name} weight in kg`}
            value={set.weightKg}
            onChange={(weightKg) => onChange({ weightKg })}
            decimals
            max={MAX_WEIGHT_KG}
            placeholder={placeholder(set.target.weightKg)}
            className="w-full"
          />
          <NumberCell
            key={`reps-${filled}`}
            label={`${name} reps`}
            value={set.reps}
            onChange={(reps) => onChange({ reps })}
            max={MAX_REPS}
            placeholder={placeholder(set.target.reps)}
            className="w-full"
          />
          <NumberCell
            label={`${name} reps in reserve`}
            value={set.rir}
            onChange={(rir) => onChange({ rir })}
            max={MAX_RIR}
            className="w-full"
          />
        </>
      )}

      {/* The tick's column is always there, so the row never shifts when it pops in. */}
      <div className="flex justify-center">
        <AnimatePresence initial={false}>
          {ready && (
            <motion.button
              key="tick"
              type="button"
              onClick={onToggle}
              aria-pressed={done}
              aria-label={done ? `${name} done. Tap to undo` : `Complete ${name.toLowerCase()}`}
              initial={{ scale: 0, rotate: -90, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1, transition: spring.bouncy }}
              exit={{ scale: 0, opacity: 0, transition: { duration: 0.15 } }}
              whileTap={{ scale: pressScale - 0.08 }}
              className={`flex size-9 items-center justify-center rounded-full transition-colors duration-200 ${
                done ? 'bg-accent text-accent-foreground' : 'text-accent-soft-foreground ring-2 ring-accent ring-inset'
              }`}
            >
              {/* A small "stamp" when the set gets completed. */}
              <motion.span
                key={done ? 'done' : 'todo'}
                initial={done ? { scale: 0.4 } : false}
                animate={{ scale: 1, transition: spring.bouncy }}
                className="flex"
              >
                <Check aria-hidden className="size-5" />
              </motion.span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </SwipeToDelete>
  )
}
