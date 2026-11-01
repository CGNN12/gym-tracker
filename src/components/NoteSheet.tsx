import { PencilToSquare } from '@gravity-ui/icons'
import { TextArea } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { MorphButton, MorphSheet } from './MorphSheet'

/** Longest note, in words (a counter under the field shows how many are left). */
export const MAX_NOTE_WORDS = 50
/** Typing pauses this long (ms) before the note is written to the database. */
const SAVE_DELAY_MS = 400

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length

/**
 * Round amber button that opens an exercise's note: the amber twin of RestPill (amber is
 * the same tone as the warm-up "W"). It looks the same whether or not there's a note.
 * Shares its `layoutId` with NoteSheet, which grows out of it.
 */
export function NoteButton({ layoutId, hidden, onPress }: { layoutId: string; hidden: boolean; onPress: () => void }) {
  return (
    <MorphButton
      layoutId={layoutId}
      hidden={hidden}
      onPress={onPress}
      label="Note"
      className="flex size-8 items-center justify-center bg-warning/18 text-white ring-1 ring-warning ring-inset"
    >
      <PencilToSquare aria-hidden className="size-4" />
    </MorphButton>
  )
}

interface NoteSheetProps {
  /** Same as the NoteButton it grows out of. */
  layoutId: string
  exerciseName: string
  /** The note when the sheet opens; from then on the sheet's own state is the truth. */
  initialNote: string
  /** Called ~400 ms after typing pauses, and right away on close. */
  onChange: (note: string) => void
  onClose: () => void
}

/**
 * Floating note card for one exercise, growing out of its NoteButton (see MorphSheet).
 * Wrap it in <AnimatePresence>.
 * The note is kept here while typing and saved with a short delay, so the workout page
 * doesn't re-render on every key.
 */
export function NoteSheet({ layoutId, exerciseName, initialNote, onChange, onClose }: NoteSheetProps) {
  const [text, setText] = useState(initialNote)

  // ---- Saving: after a pause in typing, and at once on close/unmount ----------------------
  const saved = useRef(initialNote)
  const latest = useRef(text)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    latest.current = text
    onChangeRef.current = onChange
  })
  const flush = () => {
    if (latest.current === saved.current) return
    saved.current = latest.current
    onChangeRef.current(latest.current)
  }
  useEffect(() => {
    const id = window.setTimeout(flush, SAVE_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [text])
  useEffect(() => flush, [])

  // Over the limit, the new text is refused (deleting words always works).
  function onType(next: string) {
    if (wordCount(next) > MAX_NOTE_WORDS && wordCount(next) > wordCount(text)) return
    setText(next)
  }

  return (
    <MorphSheet
      layoutId={layoutId}
      label={`Note · ${exerciseName}`}
      collapsed={<PencilToSquare className="size-4" />}
      collapsedClassName="bg-[color-mix(in_oklab,var(--warning)_18%,var(--surface))] text-white ring-warning"
      ringClassName="ring-warning"
      onCloseStart={flush}
      onClose={onClose}
    >
      <h2 className="truncate font-semibold">Note · {exerciseName}</h2>
      <div className="flex flex-col gap-1">
        <TextArea
          aria-label="Note"
          placeholder="Add a note…"
          value={text}
          onChange={(e) => onType(e.target.value)}
          rows={2}
          // Grows with the text (50 words fit); scrolls only if the keyboard leaves too little room.
          className="max-h-[40dvh] w-full resize-none field-sizing-content"
        />
        <div className="self-end text-xs text-muted tabular-nums" aria-live="polite">
          {wordCount(text)}/{MAX_NOTE_WORDS}
        </div>
      </div>
    </MorphSheet>
  )
}
