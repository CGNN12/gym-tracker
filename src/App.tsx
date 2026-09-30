import { Button } from '@heroui/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { fadeUp, pressScale, spring, stagger } from './lib/motion'

/** Temporary smoke screen proving Tailwind, HeroUI and motion are wired up. Replaced by the real app shell. */
export default function App() {
  const [reps, setReps] = useState(0)

  return (
    <motion.main
      className="flex h-full flex-col items-center justify-center gap-6 px-6 text-center"
      variants={stagger(0.08)}
      initial="hidden"
      animate="show"
    >
      <motion.img
        src="/favicon.svg"
        alt=""
        className="size-24 rounded-3xl shadow-lg"
        initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={spring.bouncy}
      />

      <motion.div variants={fadeUp}>
        <h1 className="text-3xl font-bold">Gym Tracker</h1>
        <p className="mt-1 text-muted">Tooling is ready.</p>
      </motion.div>

      <motion.div variants={fadeUp} whileTap={{ scale: pressScale }}>
        <Button size="lg" onPress={() => setReps((r) => r + 1)}>
          Reps:
          <motion.span
            key={reps}
            className="inline-block tabular-nums"
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            {reps}
          </motion.span>
        </Button>
      </motion.div>
    </motion.main>
  )
}
