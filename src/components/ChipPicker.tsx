import { motion } from 'motion/react'
import { useId } from 'react'
import { pressScale, spring } from '../lib/motion'

interface ChipPickerProps<T extends string> {
  /** Accessible name for the whole group, e.g. "Muscle group". */
  label: string
  options: readonly T[]
  /** Selected option; `null` = nothing selected (e.g. a custom value that isn't a preset). */
  value: T | null
  onChange: (value: T) => void
  /** Optional display text per option (defaults to the option itself). */
  renderLabel?: (option: T) => string
  /** 'wrap' = multi-line grid of chips, 'scroll' = one horizontally scrollable row. */
  layout?: 'wrap' | 'scroll'
  /** 'accent' = green (default), 'rest' = blue, for time/rest related choices. */
  tone?: 'accent' | 'rest'
}

// Selected-chip styles per tone. All text/background pairs are AAA (see theme.css):
// black on green = 9.2:1, light blue on blue tint = 9.9:1.
const TONES = {
  accent: { highlight: 'bg-accent', selectedText: 'text-accent-foreground' },
  rest: { highlight: 'bg-rest-soft ring-1 ring-inset ring-rest', selectedText: 'text-rest-soft-foreground' },
}

/**
 * Single-choice picker made of pill "chips". The highlight behind the selected chip
 * is one shared element (`layoutId`), so it slides between chips like the tab bar.
 */
export function ChipPicker<T extends string>({
  label,
  options,
  value,
  onChange,
  renderLabel = (o) => o,
  layout = 'wrap',
  tone = 'accent',
}: ChipPickerProps<T>) {
  // Unique per instance, so two pickers on screen don't share (and fight over) one highlight.
  const layoutId = useId()
  const styles = TONES[tone]

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={
        layout === 'scroll'
          ? '-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]'
          : 'flex flex-wrap gap-2'
      }
    >
      {options.map((option) => {
        const selected = option === value
        return (
          <motion.button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            whileTap={{ scale: pressScale }}
            className={`relative shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ${
              selected ? `border-transparent ${styles.selectedText}` : 'border-border text-foreground'
            }`}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                className={`absolute inset-0 rounded-full ${styles.highlight}`}
                transition={spring.snappy}
              />
            )}
            <span className="relative">{renderLabel(option)}</span>
          </motion.button>
        )
      })}
    </div>
  )
}
