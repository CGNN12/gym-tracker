import { Stopwatch } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { formatDuration } from '../lib/format'
import { spring } from '../lib/motion'
import { MorphButton, MorphSheet } from './MorphSheet'
import { RestTimePicker } from './RestTimePicker'

/**
 * Blue pill with an exercise's rest time (blue = rest/time, see theme.css). The digits roll on change.
 * Shares its `layoutId` with RestSheet, which grows out of it.
 */
export function RestPill({
  layoutId,
  restSec,
  hidden,
  onPress,
}: {
  layoutId: string
  restSec: number
  /** true while its sheet is open. */
  hidden: boolean
  onPress: () => void
}) {
  return (
    <MorphButton
      layoutId={layoutId}
      hidden={hidden}
      onPress={onPress}
      label={`Rest time ${formatDuration(restSec)}. Change`}
      className="flex h-8 items-center gap-1.5 bg-rest-soft px-3 text-sm font-semibold text-rest-soft-foreground ring-1 ring-rest ring-inset"
    >
      <Stopwatch aria-hidden className="size-4" />
      <span className="relative overflow-hidden tabular-nums">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={restSec}
            className="block"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={spring.snappy}
          >
            {formatDuration(restSec)}
          </motion.span>
        </AnimatePresence>
      </span>
    </MorphButton>
  )
}

/**
 * Floating card with the full rest-time picker for one exercise, growing out of its RestPill
 * (see MorphSheet). Changes apply immediately; while shrinking back, the card shows the
 * pill with the new time. Wrap it in <AnimatePresence>.
 */
export function RestSheet({
  layoutId,
  exerciseName,
  restSec,
  onChange,
  onClose,
}: {
  /** Same as the RestPill it grows out of. */
  layoutId: string
  exerciseName: string
  restSec: number
  onChange: (restSec: number) => void
  onClose: () => void
}) {
  return (
    <MorphSheet
      layoutId={layoutId}
      label={`Rest · ${exerciseName}`}
      collapsed={
        <>
          <Stopwatch className="size-4" />
          <span className="tabular-nums">{formatDuration(restSec)}</span>
        </>
      }
      collapsedClassName="bg-[color-mix(in_oklab,var(--rest)_18%,var(--surface))] text-sm font-semibold text-rest-soft-foreground ring-rest"
      ringClassName="ring-rest"
      onClose={onClose}
    >
      <h2 className="truncate font-semibold">Rest · {exerciseName}</h2>
      <div className="mt-2 mb-3">
        <RestTimePicker value={restSec} onChange={onChange} label="Rest" />
      </div>
    </MorphSheet>
  )
}
