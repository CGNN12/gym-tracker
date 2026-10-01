import { Button, Drawer, FieldError, Input, Label, TextField } from '@heroui/react'
import { useState } from 'react'
import { db } from '../db/db'
import { EQUIPMENT, MUSCLE_GROUPS, type Equipment, type Exercise, type MuscleGroup, type Tracking } from '../db/types'
import { deleteExercise } from '../db/workouts'
import { ChipPicker } from './ChipPicker'
import { ConfirmDeleteButton } from './ConfirmDeleteButton'
import { RestTimePicker } from './RestTimePicker'

const TRACKING: readonly Tracking[] = ['reps', 'time']
const TRACKING_LABELS: Record<Tracking, string> = { reps: 'Weight & reps', time: 'Time' }

interface Props {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** Exercise to edit; undefined means "create new". */
  exercise?: Exercise
}

/**
 * Bottom sheet (HeroUI Drawer) for creating or editing an exercise in the library.
 * It can be dismissed by dragging the handle/header down, tapping outside or Cancel.
 */
export function ExerciseFormSheet({ isOpen, onOpenChange, exercise }: Props) {
  return (
    // Opaque (not "blur") backdrop: blurring the whole page behind the sheet is expensive on phones.
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog className="max-h-[90dvh]">
          {/* Mounted only while open, so the form state starts fresh every time. */}
          <ExerciseForm exercise={exercise} onDone={() => onOpenChange(false)} />
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

function ExerciseForm({ exercise, onDone }: { exercise?: Exercise; onDone: () => void }) {
  const [name, setName] = useState(exercise?.name ?? '')
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(exercise?.muscleGroup ?? 'Chest')
  const [equipment, setEquipment] = useState<Equipment>(exercise?.equipment ?? 'Barbell')
  const [tracking, setTracking] = useState<Tracking>(exercise?.tracking ?? 'reps')
  const [restSec, setRestSec] = useState(exercise?.defaultRestSec ?? 90)
  const [nameError, setNameError] = useState<string | null>(null)

  const trimmed = name.trim()

  async function save() {
    if (!trimmed) return
    const lower = trimmed.toLowerCase()
    const duplicate = await db.exercises
      .filter((e) => e.id !== exercise?.id && e.name.toLowerCase() === lower)
      .first()
    if (duplicate) {
      setNameError(`"${duplicate.name}" already exists`)
      return
    }

    const data = { name: trimmed, muscleGroup, equipment, defaultRestSec: restSec }
    // `tracking` is only stored for time exercises.
    const time = tracking === 'time'
    if (exercise?.id != null) {
      // undefined removes the field, so switching back to weight & reps leaves no trace.
      await db.exercises.update(exercise.id, { ...data, tracking: time ? 'time' : undefined })
    } else {
      await db.exercises.add({ ...data, ...(time ? { tracking: 'time' as const } : {}), isCustom: true })
    }
    onDone()
  }

  async function remove() {
    // Also removes the exercise from any workout template that uses it.
    if (exercise?.id != null) await deleteExercise(exercise.id)
    onDone()
  }

  return (
    <>
      <Drawer.Handle />
      <Drawer.Header>
        <Drawer.Heading>{exercise ? 'Edit exercise' : 'New exercise'}</Drawer.Heading>
      </Drawer.Header>

      <Drawer.Body className="flex flex-col gap-5">
        <TextField
          value={name}
          onChange={(v) => {
            setName(v)
            setNameError(null)
          }}
          isInvalid={nameError != null}
        >
          <Label>Name</Label>
          <Input placeholder="e.g. Incline Cable Press" />
          <FieldError>{nameError}</FieldError>
        </TextField>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Muscle group</h3>
          <ChipPicker label="Muscle group" options={MUSCLE_GROUPS} value={muscleGroup} onChange={setMuscleGroup} />
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Equipment</h3>
          <ChipPicker label="Equipment" options={EQUIPMENT} value={equipment} onChange={setEquipment} />
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Track</h3>
          <ChipPicker
            label="Track"
            options={TRACKING}
            value={tracking}
            onChange={setTracking}
            renderLabel={(t) => TRACKING_LABELS[t]}
          />
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Default rest</h3>
          <RestTimePicker value={restSec} onChange={setRestSec} label="Default rest" />
        </section>
      </Drawer.Body>

      <Drawer.Footer className="flex-wrap">
        {exercise?.isCustom && (
          <ConfirmDeleteButton onConfirm={remove} className="mr-auto" />
        )}
        <Button slot="close" variant="secondary">
          Cancel
        </Button>
        <Button onPress={save} isDisabled={!trimmed}>
          Save
        </Button>
      </Drawer.Footer>
    </>
  )
}
