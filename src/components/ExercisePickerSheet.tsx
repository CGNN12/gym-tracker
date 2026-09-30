import { Check } from '@gravity-ui/icons'
import { Button, Drawer, SearchField } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { db } from '../db/db'
import type { Exercise } from '../db/types'
import { FIRST_PAINT_ROWS, groupExercises, MUSCLE_FILTERS, useWarmUp, type MuscleFilter } from '../lib/exerciseList'
import { spring } from '../lib/motion'
import { ChipPicker } from './ChipPicker'

interface Props {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** Exercises already in the template: shown as "Added" and not selectable. */
  addedIds: ReadonlySet<number>
  /** Called with the selected exercises, in the order they were tapped. */
  onAdd: (exercises: Exercise[]) => void
}

/**
 * Bottom sheet for picking exercises from the library into a workout template.
 * Search + muscle filter like the Exercises page; tap rows to select several at once.
 */
export function ExercisePickerSheet({ isOpen, onOpenChange, addedIds, onAdd }: Props) {
  return (
    // Opaque (not "blur") backdrop: blurring the whole page behind the sheet is expensive on phones.
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="bottom">
        {/* Fixed height, so the sheet doesn't jump in size while filtering. */}
        <Drawer.Dialog className="h-[85dvh]">
          {/* Mounted only while open, so the selection starts empty every time. */}
          <Picker
            addedIds={addedIds}
            onDone={(picked) => {
              if (picked.length > 0) onAdd(picked)
              onOpenChange(false)
            }}
          />
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

function Picker({ addedIds, onDone }: { addedIds: ReadonlySet<number>; onDone: (picked: Exercise[]) => void }) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MuscleFilter>('All')
  const [selected, setSelected] = useState<Exercise[]>([])
  // Typing stays instant; the list follows as a low-priority render.
  const deferredQuery = useDeferredValue(query)
  // Only the first rows while the sheet slides up; the rest right after.
  const warm = useWarmUp()

  const { sections, total } = useMemo(
    () => groupExercises(exercises ?? [], deferredQuery, filter, warm ? Infinity : FIRST_PAINT_ROWS),
    [exercises, deferredQuery, filter, warm],
  )
  const selectedIds = useMemo(() => new Set(selected.map((e) => e.id)), [selected])

  // Stable identity (useCallback), so memoized rows don't re-render when another row is toggled.
  const toggle = useCallback((exercise: Exercise) => {
    setSelected((prev) => (prev.some((e) => e.id === exercise.id) ? prev.filter((e) => e.id !== exercise.id) : [...prev, exercise]))
  }, [])

  const count = selected.length

  return (
    <>
      <Drawer.Handle />
      <Drawer.Header>
        <Drawer.Heading>Add exercises</Drawer.Heading>
      </Drawer.Header>

      <div className="mt-4 flex flex-col gap-3">
        <SearchField value={query} onChange={setQuery} aria-label="Search exercises">
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Search name or equipment" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <ChipPicker label="Filter by muscle group" options={MUSCLE_FILTERS} value={filter} onChange={setFilter} layout="scroll" />
      </div>

      <Drawer.Body className="mt-2 text-foreground">
        {/* Keyed by filter: tapping a muscle chip fades the new list in; typing doesn't re-animate. */}
        <motion.div key={filter} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring.smooth}>
          {sections.map(({ group, items }) => (
            <section key={group} className="mt-3">
              <h3 className="py-1 text-xs font-semibold tracking-wider text-muted uppercase">{group}</h3>
              <ul>
                {items.map((e) => (
                  <li key={e.id}>
                    <PickerRow exercise={e} added={addedIds.has(e.id!)} selected={selectedIds.has(e.id)} onToggle={toggle} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {exercises && total === 0 && <p className="py-10 text-center text-muted">No exercises match your search.</p>}
        </motion.div>
      </Drawer.Body>

      <Drawer.Footer className="mt-4">
        <Button slot="close" variant="secondary">
          Cancel
        </Button>
        <Button onPress={() => onDone(selected)} isDisabled={count === 0}>
          Add
          {/* The count rolls when it changes, like the rest-time digits. */}
          <span className="relative inline-flex overflow-hidden tabular-nums">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={count}
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -12, opacity: 0 }}
                transition={spring.snappy}
              >
                {count > 0 ? count : ''}
              </motion.span>
            </AnimatePresence>
          </span>
        </Button>
      </Drawer.Footer>
    </>
  )
}

/**
 * One selectable row. `memo` + CSS-only press/check effects keep 100+ rows cheap.
 */
const PickerRow = memo(function PickerRow({
  exercise,
  added,
  selected,
  onToggle,
}: {
  exercise: Exercise
  added: boolean
  selected: boolean
  onToggle: (exercise: Exercise) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(exercise)}
      disabled={added}
      aria-pressed={added ? undefined : selected}
      className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] active:bg-surface-tertiary disabled:active:scale-100 disabled:active:bg-transparent"
    >
      <div className="min-w-0 flex-1">
        <div className={`truncate font-medium ${added ? 'text-muted' : ''}`}>{exercise.name}</div>
        <div className="mt-0.5 text-sm text-muted">{added ? 'Already in this workout' : exercise.equipment}</div>
      </div>
      {!added && (
        // Green filled circle with a black check when selected (9.2:1); grey ring otherwise.
        <span
          aria-hidden
          className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] duration-200 ${
            selected ? 'scale-100 border-accent bg-accent text-accent-foreground' : 'scale-90 border-field-border'
          }`}
        >
          <Check className={`size-4 transition-opacity duration-150 ${selected ? 'opacity-100' : 'opacity-0'}`} />
        </span>
      )}
    </button>
  )
})
