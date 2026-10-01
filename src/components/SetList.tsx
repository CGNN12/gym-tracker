import { Plus, TrashBin } from '@gravity-ui/icons'
import { Button, Input } from '@heroui/react'
import { animate, AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import type { TemplateSet, Tracking } from '../db/types'
import { MAX_DURATION_SEC, MAX_REPS, MAX_SETS, MAX_WEIGHT_KG } from '../db/workouts'
import { spring } from '../lib/motion'
import { setLabels, setName, type SetLabel } from '../lib/setNumbers'
import { SetNumber } from './SetNumber'

/** A set in the editor draft. `key` is only for React/animations and is never saved. */
export type DraftSet = TemplateSet & { key: number }

interface SetListProps {
  sets: DraftSet[]
  /** 'time' = SET | TIME rows (e.g. Plank) instead of SET | KG | REPS. */
  tracking: Tracking
  onChange: (sets: DraftSet[]) => void
  /** Creates a new draft set (with a fresh key) copying `from`, or blank. */
  makeSet: (from?: TemplateSet) => DraftSet
}

/** Swipe further left than this (px), or flick faster than DELETE_VELOCITY, to delete a set. */
const DELETE_DISTANCE = 96
const DELETE_VELOCITY = -600

/**
 * The sets of one exercise in a template: SET | KG | REPS rows (SET | TIME for time
 * exercises), "Add set" below.
 * Tap a set's number to make it a warm-up ("W") or back.
 * Swipe a row to the left to delete it (a red "trash" area is revealed behind it);
 * the last remaining set can't be deleted.
 */
export function SetList({ sets, tracking, onChange, makeSet }: SetListProps) {
  const canDelete = sets.length > 1

  function update(key: number, patch: Partial<TemplateSet>) {
    onChange(sets.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  }

  function remove(key: number) {
    onChange(sets.filter((s) => s.key !== key))
  }

  const labels = setLabels(sets)

  function add() {
    // A new set copies the previous one, so usually nothing needs typing.
    onChange([...sets, makeSet(sets.at(-1))])
  }

  const columns = tracking === 'time' ? 'grid-cols-[2.5rem_1fr]' : 'grid-cols-[2.5rem_1fr_1fr]'

  return (
    <div className="flex flex-col gap-1">
      <div className={`grid ${columns} gap-2 px-1 text-xs font-semibold tracking-wider text-muted uppercase`}>
        <span className="text-center">Set</span>
        {tracking === 'time' ? (
          <span className="text-center">Time</span>
        ) : (
          <>
            <span className="text-center">kg</span>
            <span className="text-center">Reps</span>
          </>
        )}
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
              <SetRow
                label={labels[i]}
                set={set}
                tracking={tracking}
                columns={columns}
                canDelete={canDelete}
                onChange={(patch) => update(set.key, patch)}
                onDelete={() => remove(set.key)}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <Button variant="secondary" size="sm" fullWidth onPress={add} isDisabled={sets.length >= MAX_SETS} className="mt-2">
        <Plus />
        Add set
      </Button>
    </div>
  )
}

function SetRow({
  label,
  set,
  tracking,
  columns,
  canDelete,
  onChange,
  onDelete,
}: {
  label: SetLabel
  set: TemplateSet
  tracking: Tracking
  columns: string
  canDelete: boolean
  onChange: (patch: Partial<TemplateSet>) => void
  onDelete: () => void
}) {
  return (
    <SwipeToDelete
      canDelete={canDelete}
      onDelete={onDelete}
      className={`grid ${columns} items-center gap-2 rounded-2xl bg-surface px-1`}
    >
      <SetNumber label={label} onToggle={() => onChange({ warmup: !set.warmup })} />
      {tracking === 'time' ? (
        <DurationCell
          label={`${setName(label)} duration`}
          value={set.durationSec ?? null}
          onChange={(durationSec) => onChange({ durationSec: durationSec ?? undefined })}
        />
      ) : (
        <>
          <NumberCell
            label={`${setName(label)} weight in kg`}
            value={set.weightKg}
            onChange={(weightKg) => onChange({ weightKg })}
            decimals
            max={MAX_WEIGHT_KG}
          />
          <NumberCell
            label={`${setName(label)} reps`}
            value={set.reps}
            onChange={(reps) => onChange({ reps })}
            max={MAX_REPS}
          />
        </>
      )}
    </SwipeToDelete>
  )
}

/**
 * A row that can be swiped to the left to delete it: a red "trash" area is revealed
 * behind it, and past DELETE_DISTANCE (or with a fast flick) the row slides out and
 * `onDelete` runs. Vertical swipes keep scrolling the page. `className` styles the
 * moving row itself; give it an opaque background so the red area stays hidden.
 */
export function SwipeToDelete({
  canDelete,
  onDelete,
  className,
  children,
}: {
  canDelete: boolean
  onDelete: () => void
  className: string
  children: ReactNode
}) {
  const x = useMotionValue(0)
  // The red area behind the row fades in as the row is pulled left.
  const trashOpacity = useTransform(x, [-DELETE_DISTANCE, -16], [1, 0])
  const rowRef = useRef<HTMLDivElement>(null)

  async function handleDragEnd(_: PointerEvent, info: PanInfo) {
    if (info.offset.x < -DELETE_DISTANCE || info.velocity.x < DELETE_VELOCITY) {
      // Slide the row fully out first, then remove it (the list collapses the gap).
      await animate(x, -(rowRef.current?.offsetWidth ?? 400), { ...spring.snappy, velocity: info.velocity.x })
      onDelete()
    }
    // Otherwise dragConstraints spring it back to 0.
  }

  return (
    <div className="relative py-1">
      {canDelete && (
        <motion.div
          aria-hidden
          style={{ opacity: trashOpacity }}
          className="absolute inset-y-1 inset-x-0 flex items-center justify-end rounded-2xl bg-danger pr-4 text-danger-foreground"
        >
          <TrashBin className="size-5" />
        </motion.div>
      )}
      <motion.div
        ref={rowRef}
        style={{ x }}
        drag={canDelete ? 'x' : false}
        // Decide the direction after a few px: vertical swipes keep scrolling the page.
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        // Rubber band: follows the finger to the left, barely moves to the right.
        dragElastic={{ left: 1, right: 0.05 }}
        onDragEnd={handleDragEnd}
        className={`relative touch-pan-y ${className}`}
      >
        {children}
      </motion.div>
    </div>
  )
}

/**
 * Numeric text field. It keeps its own text so in-between states like "62." or "62,"
 * can be typed (a Turkish keyboard's decimal key is a comma); the parsed number (or
 * null when empty) is reported on every change. Keystrokes that would make the text
 * invalid are ignored.
 *
 * The text is only read from `value` on mount. To set a new value from outside (e.g.
 * copying "Previous" into the field), change the component's `key`.
 */
export function NumberCell({
  label,
  value,
  onChange,
  decimals = false,
  max,
  placeholder = '–',
  className = 'w-20',
}: {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  decimals?: boolean
  max: number
  placeholder?: string
  /** Width of the field (an <input> needs a fixed width inside a grid, see below). */
  className?: string
}) {
  const [text, setText] = useState(value == null ? '' : String(value))
  const pattern = decimals ? /^\d{0,4}([.,]\d{0,2})?$/ : /^\d{0,3}$/

  function handleChange(next: string) {
    if (!pattern.test(next)) return
    const parsed = next === '' ? null : Number(next.replace(',', '.'))
    if (parsed != null && (Number.isNaN(parsed) || parsed > max)) return
    setText(next)
    onChange(parsed)
  }

  return (
    <Input
      aria-label={label}
      value={text}
      onChange={(e) => handleChange(e.target.value)}
      inputMode={decimals ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      // Fixed, compact width: an <input> has a large intrinsic minimum width, which
      // otherwise stretches the grid past the card.
      className={`h-10 min-w-0 justify-self-center px-2 text-center tabular-nums ${className}`}
    />
  )
}

/** "130" → 90 s: the last two digits are seconds, the rest minutes (like a microwave). */
function digitsToSec(digits: string): number {
  return Number(digits.slice(0, -2) || 0) * 60 + Number(digits.slice(-2))
}

/** 90 s → "130", 45 s → "45". */
const secToDigits = (sec: number) => String(Math.floor(sec / 60) * 100 + (sec % 60))

/** "130" → "1:30", "5" → "0:05". */
function showDigits(digits: string): string {
  if (digits === '') return ''
  const padded = digits.padStart(3, '0')
  return `${Number(padded.slice(0, -2))}:${padded.slice(-2)}`
}

/**
 * Duration field, typed like a microwave: digits fill in from the right, so "1", "3",
 * "0" reads 0:01 → 0:13 → 1:30. That needs only the number keyboard (it has no ":"
 * key). "90" is accepted as 90 seconds and shown as 1:30 once the field loses focus.
 * Reports seconds (or null when empty) on every change.
 *
 * Like NumberCell, the text is only read from `value` on mount; change `key` to reset it.
 */
export function DurationCell({
  label,
  value,
  onChange,
  placeholder = '–',
  className = 'w-24',
}: {
  label: string
  value: number | null
  onChange: (seconds: number | null) => void
  placeholder?: string
  className?: string
}) {
  const [digits, setDigits] = useState(value == null ? '' : secToDigits(value))

  function handleChange(next: string) {
    const d = next.replace(/\D/g, '').replace(/^0+/, '')
    if (d.length > 4) return
    const sec = d === '' ? null : digitsToSec(d)
    if (sec != null && sec > MAX_DURATION_SEC) return
    setDigits(d)
    onChange(sec)
  }

  return (
    <Input
      aria-label={label}
      value={showDigits(digits)}
      onChange={(e) => handleChange(e.target.value)}
      // Tidy "0:90" into "1:30" when done typing.
      onBlur={() => digits !== '' && setDigits(secToDigits(digitsToSec(digits)))}
      inputMode="numeric"
      placeholder={placeholder}
      className={`h-10 min-w-0 justify-self-center px-2 text-center tabular-nums ${className}`}
    />
  )
}
