import { ChevronRight, Clock, Magnifier, Plus } from '@gravity-ui/icons'
import { Button, Chip, SearchField } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, LayoutGroup, motion, type Variants } from 'motion/react'
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { ChipPicker } from '../components/ChipPicker'
import { ExerciseFormSheet } from '../components/ExerciseFormSheet'
import { Page } from '../components/Page'
import { db } from '../db/db'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../db/types'
import { formatDuration } from '../lib/format'
import { fadeUp, spring } from '../lib/motion'

type Filter = 'All' | MuscleGroup
const FILTERS: readonly Filter[] = ['All', ...MUSCLE_GROUPS]

/** Rows rendered on the first frame; the rest are added once the page transition is done. */
const FIRST_PAINT_ROWS = 12
/** Roughly the page-transition length (ms). */
const WARMUP_MS = 350

/**
 * Row/section enter & exit. `custom` = whether this change should animate:
 * true for muscle-filter changes, false for typing in search (instant, no jank).
 * Using `custom` (instead of plain props) matters for exit: AnimatePresence passes
 * its *latest* `custom` to rows that are already leaving.
 */
const rowVariants: Variants = {
  enter: (animate: boolean) => (animate ? { opacity: 0, scale: 0.97 } : { opacity: 1, scale: 1 }),
  shown: { opacity: 1, scale: 1, transition: spring.smooth },
  leave: (animate: boolean) =>
    animate ? { opacity: 0, scale: 0.97, transition: { duration: 0.12 } } : { opacity: 0, transition: { duration: 0 } },
}

export function ExercisesPage() {
  // useLiveQuery re-runs the query whenever the table changes, so adding/editing an
  // exercise in the sheet updates this list automatically. `undefined` = still loading.
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('All')
  const [animateChanges, setAnimateChanges] = useState(false)
  const [warm, setWarm] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Exercise | undefined>()

  // The search box updates `query` immediately (so typing never lags); the list reads
  // this deferred copy, which React updates as a low-priority render.
  const deferredQuery = useDeferredValue(query)

  // Mounting ~100 rows while the page is sliding in drops frames on phones, so the
  // first render shows only the rows above the fold and the rest follow right after.
  useEffect(() => {
    const id = setTimeout(() => setWarm(true), WARMUP_MS)
    return () => clearTimeout(id)
  }, [])

  // Filter, then group by muscle (in MUSCLE_GROUPS order) for sectioned display.
  const { sections, total } = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    const matches = (exercises ?? []).filter(
      (e) =>
        (filter === 'All' || e.muscleGroup === filter) &&
        (!q || e.name.toLowerCase().includes(q) || e.equipment.toLowerCase().includes(q)),
    )
    // Before warm-up, keep only the first rows in display order (groups in MUSCLE_GROUPS order).
    const ordered = MUSCLE_GROUPS.flatMap((group) => matches.filter((e) => e.muscleGroup === group))
    const visible = warm ? ordered : ordered.slice(0, FIRST_PAINT_ROWS)
    const grouped = MUSCLE_GROUPS.map((group) => ({
      group,
      items: visible.filter((e) => e.muscleGroup === group),
    })).filter((s) => s.items.length > 0)
    return { sections: grouped, total: matches.length }
  }, [exercises, deferredQuery, filter, warm])

  function changeFilter(next: Filter) {
    setAnimateChanges(true)
    setFilter(next)
  }

  function changeQuery(next: string) {
    setAnimateChanges(false)
    setQuery(next)
  }

  // Stable identity (useCallback), so memoized rows don't re-render just because the page did.
  const openSheet = useCallback((exercise?: Exercise) => {
    setEditing(exercise)
    setSheetOpen(true)
  }, [])

  function clearFilters() {
    changeQuery('')
    setFilter('All')
  }

  // Layout animation (remaining rows gliding into place) only for filter changes: it
  // measures every row, which is too costly to do on each keystroke.
  const layout = animateChanges ? 'position' : false

  return (
    <Page
      title="Exercises"
      action={
        <Button size="sm" onPress={() => openSheet()}>
          <Plus />
          New
        </Button>
      }
    >
      <motion.div variants={fadeUp} className="flex flex-col gap-3">
        <SearchField value={query} onChange={changeQuery} aria-label="Search exercises">
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Search name or equipment" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <ChipPicker
          label="Filter by muscle group"
          options={FILTERS}
          value={filter}
          onChange={changeFilter}
          layout="scroll"
        />
      </motion.div>

      <motion.div variants={fadeUp}>
        {exercises && (
          <p className="mb-1 text-sm text-muted" aria-live="polite">
            {total} {total === 1 ? 'exercise' : 'exercises'}
          </p>
        )}

        {/* LayoutGroup: sections and rows share layout animations, so when rows
            disappear the remaining ones glide into their new positions. */}
        <LayoutGroup>
          <AnimatePresence initial={false} mode="popLayout" custom={animateChanges}>
            {sections.map(({ group, items }) => (
              <motion.section
                key={group}
                layout={layout}
                custom={animateChanges}
                variants={rowVariants}
                initial="enter"
                animate="shown"
                exit="leave"
                className="mt-4"
              >
                {/* Solid background (no blur): blur on a sticky element re-renders on every scroll frame. */}
                <h2 className="sticky top-0 z-10 -mx-4 bg-background px-4 py-2 text-xs font-semibold tracking-wider text-muted uppercase">
                  {group}
                </h2>
                <ul className="flex flex-col">
                  <AnimatePresence initial={false} mode="popLayout" custom={animateChanges}>
                    {items.map((e) => (
                      <motion.li
                        key={e.id}
                        layout={layout}
                        custom={animateChanges}
                        variants={rowVariants}
                        initial="enter"
                        animate="shown"
                        exit="leave"
                      >
                        <ExerciseRow exercise={e} onOpen={openSheet} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </motion.section>
            ))}
          </AnimatePresence>
        </LayoutGroup>

        <AnimatePresence>
          {exercises && total === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-3 py-12 text-center"
            >
              <Magnifier aria-hidden className="size-8 text-muted" />
              <p className="text-muted">No exercises match your search.</p>
              <Button size="sm" variant="secondary" onPress={clearFilters}>
                Clear filters
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <ExerciseFormSheet isOpen={sheetOpen} onOpenChange={setSheetOpen} exercise={editing} />
    </Page>
  )
}

/**
 * One list row. `memo` skips re-rendering rows whose exercise didn't change (e.g. while
 * typing in search), and the press effect is plain CSS — cheaper than a motion component
 * per row when there are 100+ of them.
 */
const ExerciseRow = memo(function ExerciseRow({
  exercise,
  onOpen,
}: {
  exercise: Exercise
  onOpen: (exercise: Exercise) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(exercise)}
      className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-3 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] active:bg-surface"
    >
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{exercise.name}</div>
        <div className="mt-0.5 flex items-center gap-2 text-sm">
          <span className="text-muted">{exercise.equipment}</span>
          {/* Blue = rest/time (see theme.css). */}
          <span className="flex items-center gap-1 text-rest-soft-foreground">
            <Clock aria-hidden className="size-3.5" />
            {formatDuration(exercise.defaultRestSec)}
          </span>
        </div>
      </div>
      {exercise.isCustom && (
        <Chip size="sm" variant="soft" color="accent">
          Custom
        </Chip>
      )}
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
    </button>
  )
})
