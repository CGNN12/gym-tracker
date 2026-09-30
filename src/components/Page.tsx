import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { stagger } from '../lib/motion'

interface PageProps {
  title: string
  /** Optional element on the right of the title, e.g. an "Add" button. */
  action?: ReactNode
  children?: ReactNode
}

/**
 * Standard page layout: large title + content.
 *
 * The title intentionally has no animation of its own (design decision): it simply
 * moves with the page transition. Direct children that use the `fadeUp` variant
 * appear one after another (stagger) when the page mounts.
 */
export function Page({ title, action, children }: PageProps) {
  return (
    <motion.div variants={stagger(0.06, 0.05)} initial="hidden" animate="show" className="flex flex-col gap-4">
      <header className="flex min-h-10 items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {action}
      </header>
      {children}
    </motion.div>
  )
}
