import { Minus, Plus } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { formatDuration } from '../lib/format'
import { spring } from '../lib/motion'
import { ChipPicker } from './ChipPicker'

const STEP = 15
const MIN = 0
const MAX = 600
/** Quick picks, in seconds. Stored as strings because ChipPicker works with string options. */
const PRESETS = ['45', '60', '90', '120', '150', '180', '240'] as const

interface RestTimePickerProps {
  /** Rest time in seconds. */
  value: number
  onChange: (seconds: number) => void
  label?: string
}

/**
 * Rest-time control: a big blue m:ss readout with round −/+ buttons (15 s steps) and
 * one-tap presets. Designed to be reused wherever rest is edited — exercise library,
 * workout templates and during a live workout.
 */
export function RestTimePicker({ value, onChange, label = 'Rest time' }: RestTimePickerProps) {
  // Remember which way the value moved, so the digits roll up (+) or down (−).
  const [direction, setDirection] = useState(1)

  function set(next: number) {
    const clamped = Math.min(MAX, Math.max(MIN, next))
    if (clamped === value) return
    setDirection(clamped > value ? 1 : -1)
    onChange(clamped)
  }

  const preset = PRESETS.find((p) => Number(p) === value) ?? null

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-4 rounded-3xl bg-rest-soft p-4">
      <div className="flex items-center justify-between">
        <RoundButton label={`Decrease ${label.toLowerCase()} by ${STEP} seconds`} onPress={() => set(value - STEP)} disabled={value <= MIN}>
          <Minus className="size-5" />
        </RoundButton>

        {/* aria-live: screen readers announce the new time after each change. */}
        <div className="relative flex h-12 min-w-28 items-center justify-center overflow-hidden" aria-live="polite">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.span
              key={value}
              custom={direction}
              variants={{
                enter: (d: number) => ({ y: d * 24, opacity: 0 }),
                center: { y: 0, opacity: 1 },
                exit: (d: number) => ({ y: d * -24, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={spring.snappy}
              className="text-4xl font-bold tabular-nums text-rest-soft-foreground"
            >
              {formatDuration(value)}
            </motion.span>
          </AnimatePresence>
        </div>

        <RoundButton label={`Increase ${label.toLowerCase()} by ${STEP} seconds`} onPress={() => set(value + STEP)} disabled={value >= MAX}>
          <Plus className="size-5" />
        </RoundButton>
      </div>

      <ChipPicker
        label={`${label} presets`}
        options={PRESETS}
        value={preset}
        onChange={(p) => set(Number(p))}
        renderLabel={(p) => formatDuration(Number(p))}
        tone="rest"
      />
    </div>
  )
}

function RoundButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string
  onPress: () => void
  disabled: boolean
  children: ReactNode
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onPress}
      disabled={disabled}
      // A stronger squeeze than chips (0.96) so the round buttons feel "clicky".
      whileTap={{ scale: 0.9 }}
      transition={spring.snappy}
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-rest text-rest-foreground transition-opacity disabled:opacity-40"
    >
      {children}
    </motion.button>
  )
}
