import { motion } from 'motion/react'
import type { ComponentType, SVGProps } from 'react'
import { fadeUp, spring } from '../lib/motion'

interface EmptyStateProps {
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  title: string
  description: string
}

/** Friendly placeholder for screens that have no content yet. Use inside <Page>. */
export function EmptyState({ Icon, title, description }: EmptyStateProps) {
  return (
    <motion.div variants={fadeUp} className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <motion.div
        className="mb-2 flex size-16 items-center justify-center rounded-3xl bg-accent-soft"
        initial={{ scale: 0.5, rotate: -10 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ ...spring.bouncy, delay: 0.1 }}
      >
        <Icon aria-hidden className="size-7 text-accent-soft-foreground" />
      </motion.div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-xs text-muted">{description}</p>
    </motion.div>
  )
}
