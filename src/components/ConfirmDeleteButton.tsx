import { TrashBin } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

interface ConfirmDeleteButtonProps {
  /** Called on the second tap. */
  onConfirm: () => void
  /** First-tap label, e.g. "Delete" or "Remove". The armed label becomes "Tap again to <verb>". */
  label?: string
  /**
   * true: the armed state shows a trash icon instead of the longer "Tap again…" text, so
   * the button keeps its width (give it a fixed width via className). The text stays
   * available to screen readers.
   */
  iconWhenArmed?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

/**
 * Irreversible actions take two taps: the first one arms the button
 * ("Delete" → "Tap again to delete"), the second one calls `onConfirm`.
 */
export function ConfirmDeleteButton({
  onConfirm,
  label = 'Delete',
  iconWhenArmed = false,
  size,
  className,
}: ConfirmDeleteButtonProps) {
  const [armed, setArmed] = useState(false)
  const armedLabel = `Tap again to ${label.toLowerCase()}`

  return (
    <Button
      variant="danger-soft"
      size={size}
      onPress={() => (armed ? onConfirm() : setArmed(true))}
      aria-label={armed ? armedLabel : label}
      className={className}
    >
      {/* Crossfade the label when the button switches to "confirm" mode. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={armed ? 'confirm' : 'idle'}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
          className="flex items-center"
        >
          {armed ? iconWhenArmed ? <TrashBin aria-hidden className="size-4" /> : armedLabel : label}
        </motion.span>
      </AnimatePresence>
    </Button>
  )
}
