import { Stopwatch } from '@gravity-ui/icons'
import { Button, Drawer } from '@heroui/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { formatDuration } from '../lib/format'
import { pressScale, spring } from '../lib/motion'
import { RestTimePicker } from './RestTimePicker'

/** Blue pill with an exercise's rest time (blue = rest/time, see theme.css). The digits roll on change. */
export function RestPill({ restSec, onPress }: { restSec: number; onPress: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      aria-label={`Rest time ${formatDuration(restSec)}. Change`}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-rest-soft px-3 text-sm font-semibold text-rest-soft-foreground ring-1 ring-rest ring-inset"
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
    </motion.button>
  )
}

/**
 * Bottom sheet with the full rest-time picker for one exercise. Changes apply immediately.
 * Open while `target` is set; `target` turns undefined to close.
 */
export function RestSheet({
  target,
  onChange,
  onClose,
}: {
  target: { exerciseName: string; restSec: number } | undefined
  onChange: (restSec: number) => void
  onClose: () => void
}) {
  // Keep showing the last exercise while the sheet slides out (target turns undefined on close).
  const [shown, setShown] = useState(target)
  if (target && (target.exerciseName !== shown?.exerciseName || target.restSec !== shown.restSec)) setShown(target)

  return (
    <Drawer.Backdrop isOpen={target != null} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog>
          <Drawer.Handle />
          <Drawer.Header>
            <Drawer.Heading>Rest · {shown?.exerciseName}</Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="mt-4">
            {shown && <RestTimePicker value={shown.restSec} onChange={onChange} label="Rest" />}
          </Drawer.Body>
          <Drawer.Footer className="mt-5">
            <Button fullWidth onPress={onClose}>
              Done
            </Button>
          </Drawer.Footer>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}
