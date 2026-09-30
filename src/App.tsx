import { Button, Card, Chip, Input, Label, TextField } from '@heroui/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { fadeUp, pressScale, spring, stagger } from './lib/motion'

/** Temporary theme showcase: renders every color role once so the palette can be reviewed. Replaced by the real app shell. */
export default function App() {
  const [reps, setReps] = useState(0)

  return (
    <motion.main
      className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-4 py-8"
      variants={stagger(0.06)}
      initial="hidden"
      animate="show"
    >
      <motion.header variants={fadeUp} className="flex items-center gap-4">
        <motion.img
          src="/favicon.svg"
          alt=""
          className="size-14 rounded-2xl"
          initial={{ scale: 0.6, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={spring.bouncy}
        />
        <div>
          <h1 className="text-2xl font-bold">Gym Tracker</h1>
          <p className="text-muted">Theme preview</p>
        </div>
      </motion.header>

      <motion.div variants={fadeUp}>
        <Card>
          <Card.Header>
            <Card.Title>Push Day</Card.Title>
            <Card.Description>6 exercises · last done 3 days ago</Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="flex flex-wrap gap-2">
              <Chip color="accent">Chest</Chip>
              <Chip color="accent" variant="soft">
                Shoulders
              </Chip>
              <Chip>Triceps</Chip>
              <Chip color="warning" variant="soft">
                Deload
              </Chip>
              <Chip color="danger" variant="soft">
                Missed
              </Chip>
            </div>
          </Card.Content>
        </Card>
      </motion.div>

      {/* Blue = rest/time. Mock rest timer showing solid and soft usages. */}
      <motion.div variants={fadeUp} className="flex flex-col gap-3 rounded-3xl bg-rest-soft p-4">
        <div className="flex items-center justify-between">
          <span className="font-medium text-rest-soft-foreground">Rest · next set in</span>
          <span className="rounded-full bg-rest px-3 py-1 text-xl font-bold tabular-nums text-rest-foreground">
            1:30
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-rest-soft">
          <motion.div
            className="h-full origin-left rounded-full bg-rest"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0.6 }}
            transition={spring.smooth}
          />
        </div>
      </motion.div>

      <motion.div variants={fadeUp}>
        <TextField>
          <Label>Weight (kg)</Label>
          <Input placeholder="e.g. 80" inputMode="decimal" />
        </TextField>
      </motion.div>

      <motion.div variants={fadeUp} className="grid grid-cols-2 gap-3">
        <motion.div whileTap={{ scale: pressScale }} className="col-span-2">
          <Button fullWidth size="lg" onPress={() => setReps((r) => r + 1)}>
            Complete set
            <motion.span
              key={reps}
              className="inline-block tabular-nums"
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
            >
              ({reps})
            </motion.span>
          </Button>
        </motion.div>
        <Button fullWidth variant="secondary">Secondary</Button>
        <Button fullWidth variant="tertiary">Tertiary</Button>
        <Button fullWidth variant="outline">Outline</Button>
        <Button fullWidth variant="ghost">Ghost</Button>
        <Button fullWidth variant="danger">Delete</Button>
        <Button fullWidth variant="danger-soft">Discard</Button>
      </motion.div>

      <motion.p variants={fadeUp} className="text-sm text-muted">
        Muted text: used for hints, metadata and secondary labels. It must stay easy to read at the gym.
      </motion.p>
    </motion.main>
  )
}
