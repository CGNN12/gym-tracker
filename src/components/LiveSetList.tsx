import { Check } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useState } from 'react'
import { isSetReady, MAX_RIR } from '../db/sessions'
import type { SessionSet, SetLog } from '../db/types'
import { MAX_REPS, MAX_WEIGHT_KG } from '../db/workouts'
import { formatSet } from '../lib/format'
import { pressScale, spring } from '../lib/motion'
import { NumberCell } from './SetList'

/** SET | PREVIOUS | KG | REPS | RIR | ✓ — shared by the header and every row so the columns line up. */
const COLUMNS = 'grid grid-cols-[1.5rem_minmax(0,1fr)_3.75rem_3.25rem_2.75rem_2.5rem] items-center gap-1.5'

interface LiveSetListProps {
  exerciseId: number
  sets: SessionSet[]
  /** Last time's sets of this exercise, in order (empty if never done). */
  previous: SetLog[]
  onSetChange: (exerciseId: number, index: number, patch: Partial<SessionSet>) => void
  onToggleSet: (exerciseId: number, index: number, completing: boolean) => void
}

/**
 * The sets of one exercise during a workout. Template targets show as placeholders; the
 * tick appears once kg and reps are filled, and one tap on it completes the set.
 */
export const LiveSetList = memo(function LiveSetList({
  exerciseId,
  sets,
  previous,
  onSetChange,
  onToggleSet,
}: LiveSetListProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className={`${COLUMNS} px-1 text-xs font-semibold tracking-wider text-muted uppercase`}>
        <span className="text-center">Set</span>
        <span className="text-center">Previous</span>
        <span className="text-center">kg</span>
        <span className="text-center">Reps</span>
        <span className="text-center">RIR</span>
        <span className="sr-only">Done</span>
      </div>

      <ul className="flex flex-col gap-1">
        {sets.map((set, i) => (
          <LiveSetRow
            key={i}
            index={i}
            set={set}
            previous={previous[i]}
            onChange={(patch) => onSetChange(exerciseId, i, patch)}
            onToggle={() => onToggleSet(exerciseId, i, set.completedAt == null)}
          />
        ))}
      </ul>
    </div>
  )
})

function LiveSetRow({
  index,
  set,
  previous,
  onChange,
  onToggle,
}: {
  index: number
  set: SessionSet
  previous: SetLog | undefined
  onChange: (patch: Partial<SessionSet>) => void
  onToggle: () => void
}) {
  // The number fields keep their own text, so copying "Previous" into them remounts
  // them with the new values (a new key), see NumberCell.
  const [filled, setFilled] = useState(0)
  const ready = isSetReady(set)
  const done = set.completedAt != null
  const n = index + 1

  function copyPrevious() {
    if (!previous) return
    onChange({ weightKg: previous.weightKg, reps: previous.reps })
    setFilled((f) => f + 1)
  }

  const placeholder = (v: number | null) => (v == null ? '–' : String(v))

  return (
    <li
      className={`${COLUMNS} rounded-2xl px-1 py-1 transition-colors duration-300 ${done ? 'bg-accent/15' : ''}`}
    >
      <span className={`text-center font-semibold tabular-nums ${done ? 'text-accent-soft-foreground' : ''}`}>{n}</span>

      {previous ? (
        <button
          type="button"
          onClick={copyPrevious}
          aria-label={`Set ${n}: use last time's ${previous.weightKg} kg for ${previous.reps} reps`}
          className="h-10 truncate rounded-xl text-center text-sm text-muted tabular-nums transition-transform duration-150 active:scale-95"
        >
          {formatSet(previous.weightKg, previous.reps)}
        </button>
      ) : (
        <span aria-label="No previous set" className="text-center text-sm text-muted">
          –
        </span>
      )}

      <NumberCell
        key={`kg-${filled}`}
        label={`Set ${n} weight in kg`}
        value={set.weightKg}
        onChange={(weightKg) => onChange({ weightKg })}
        decimals
        max={MAX_WEIGHT_KG}
        placeholder={placeholder(set.target.weightKg)}
        className="w-full"
      />
      <NumberCell
        key={`reps-${filled}`}
        label={`Set ${n} reps`}
        value={set.reps}
        onChange={(reps) => onChange({ reps })}
        max={MAX_REPS}
        placeholder={placeholder(set.target.reps)}
        className="w-full"
      />
      <NumberCell
        label={`Set ${n} reps in reserve`}
        value={set.rir}
        onChange={(rir) => onChange({ rir })}
        max={MAX_RIR}
        className="w-full"
      />

      {/* The tick's column is always there, so the row never shifts when it pops in. */}
      <div className="flex justify-center">
        <AnimatePresence initial={false}>
          {ready && (
            <motion.button
              key="tick"
              type="button"
              onClick={onToggle}
              aria-pressed={done}
              aria-label={done ? `Set ${n} done. Tap to undo` : `Complete set ${n}`}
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
    </li>
  )
}
