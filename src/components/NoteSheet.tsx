import { PencilToSquare } from '@gravity-ui/icons'
import { Button, TextArea } from '@heroui/react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pressScale, spring } from '../lib/motion'

/** Longest note, in words (a counter under the field shows how many are left). */
export const MAX_NOTE_WORDS = 50
/** Typing pauses this long (ms) before the note is written to the database. */
const SAVE_DELAY_MS = 400
/**
 * The sheet is removed this long (ms) after it starts shrinking: the circle is then on the
 * button, and the button takes over. (Waiting for the spring to fully settle would keep the
 * hidden button untappable for almost a second.)
 */
const SHRINK_MS = 450

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length

// Radii set via style (not classes) so motion keeps the corners round while the size morphs.
const CIRCLE_RADIUS = 16
const PANEL_RADIUS = 28

/**
 * Round amber button that opens an exercise's note: the amber twin of RestPill (amber is
 * the same tone as the warm-up "W"). It looks the same whether or not there's a note.
 * Shares its `layoutId` with NoteSheet, which grows out of it.
 */
export function NoteButton({
  layoutId,
  hidden,
  onPress,
}: {
  layoutId: string
  /** true while its sheet is open: the sheet is the circle then. (Motion hides it too, but
   * shows it again when the page is re-measured, e.g. when the keyboard opens.) */
  hidden: boolean
  onPress: () => void
}) {
  return (
    // NoteSheet measures this wrapper to shrink back onto the button. (Not the button itself:
    // while the sheet is open, motion moves the hidden button onto the sheet.)
    <span data-note-button={layoutId} style={hidden ? { visibility: 'hidden' } : undefined} className="size-8 shrink-0">
      <motion.button
        type="button"
        layoutId={layoutId}
        onClick={onPress}
        whileTap={{ scale: pressScale }}
        transition={spring.smooth}
        aria-label="Note"
        style={{ borderRadius: CIRCLE_RADIUS }}
        className="flex size-8 items-center justify-center bg-warning/18 text-white ring-1 ring-warning ring-inset"
      >
        <PencilToSquare aria-hidden className="size-4" />
      </motion.button>
    </span>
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
 * Floating note card for one exercise, rendered into <body>. Wrap it in <AnimatePresence>.
 *
 * Opening: the amber circle grows into the card (shared `layoutId`). On the way, the circle's
 * look and icon fade out and the content fades in, kept at its final size and centered
 * (never stretched): the growing card reveals it, like a window opening around it.
 * Closing is the same in reverse: the card itself (not the button, which sits inside its
 * exercise card and would pass behind the set rows) shrinks onto the button, turning amber
 * on the way, while the content fades out inside it.
 * The note is kept here while typing and saved with a short delay, so the workout page
 * doesn't re-render on every key.
 */
export function NoteSheet({ layoutId, exerciseName, initialNote, onChange, onClose }: NoteSheetProps) {
  const reduceMotion = useReducedMotion()
  const [text, setText] = useState(initialNote)
  // 'open' (also while growing) or 'shrinking' back to the circle.
  const [phase, setPhase] = useState<'open' | 'shrinking'>('open')
  // While shrinking: where the button is, and the content's width (kept, so the text doesn't reflow).
  const [shrinkTo, setShrinkTo] = useState<{ rect: DOMRect; contentWidth: number } | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  // A ref, so the page re-rendering meanwhile (the note being saved) doesn't restart the timer.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    if (phase !== 'shrinking') return
    const id = window.setTimeout(() => onCloseRef.current(), SHRINK_MS)
    return () => window.clearTimeout(id)
  }, [phase])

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

  function close() {
    if (phase === 'shrinking') return
    flush()
    const button = document.querySelector(`[data-note-button="${layoutId}"]`)
    if (reduceMotion || !button) return onClose()
    setShrinkTo({ rect: button.getBoundingClientRect(), contentWidth: contentRef.current?.offsetWidth ?? 0 })
    setPhase('shrinking')
  }

  // Over the limit, the new text is refused (deleting words always works).
  function onType(next: string) {
    if (wordCount(next) > MAX_NOTE_WORDS && wordCount(next) > wordCount(text)) return
    setText(next)
  }

  const shown = phase === 'open'

  return createPortal(
    // While shrinking it's only a circle sitting on the button: taps already go to the page.
    <div
      role="dialog"
      aria-modal
      aria-label={`Note · ${exerciseName}`}
      className={`fixed inset-0 z-50 ${phase === 'shrinking' ? 'pointer-events-none' : ''}`}
    >
      <motion.button
        type="button"
        aria-label="Close"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'shrinking' ? 0 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        // Opaque (not blurred) backdrop: blurring the whole screen is expensive on phones.
        className="absolute inset-0 bg-backdrop"
      />
      {/* Floating card: off the screen edges, above the keyboard (the page shrinks while it's
          up, see index.html). layoutDependency: the morph only runs when opening/closing,
          so typing (the field grows) or the keyboard sliding up move the card instantly. */}
      <motion.div
        layoutId={layoutId}
        layoutDependency={phase}
        transition={spring.smooth}
        // Shrinking: the card is laid out exactly over the button, and motion glides it there.
        style={
          shrinkTo
            ? {
                borderRadius: CIRCLE_RADIUS,
                top: shrinkTo.rect.top,
                left: shrinkTo.rect.left,
                width: shrinkTo.rect.width,
                height: shrinkTo.rect.height,
              }
            : { borderRadius: PANEL_RADIUS }
        }
        // flex + centered: the content stays in the middle of the card while it grows/shrinks.
        // The thin amber ring of the button stays on the card: it reads as the button, opened.
        className={`absolute flex items-center justify-center overflow-hidden bg-overlay ring-1 ring-warning ring-inset ${
          shrinkTo ? '' : 'inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-[0_16px_48px_rgba(0,0,0,0.8)]'
        }`}
      >
        {/* The circle's look: fades into the card's while it grows, and back while it shrinks. */}
        <motion.div
          aria-hidden
          initial={{ opacity: reduceMotion ? 0 : 1 }}
          animate={{ opacity: shown ? 0 : 1 }}
          transition={{ duration: shown ? 0.2 : 0.3 }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-[color-mix(in_oklab,var(--warning)_18%,var(--surface))] text-white ring-1 ring-warning ring-inset"
        >
          {/* `layout`: kept undistorted (and centered) while the card's size changes. */}
          <motion.span layout layoutDependency={phase} transition={spring.smooth} className="flex">
            <PencilToSquare className="size-4" />
          </motion.span>
        </motion.div>
        {/* `layout`: the content keeps its size (no stretching) and stays centered while the
            card around it grows or shrinks, clipped by it. */}
        <motion.div
          ref={contentRef}
          layout
          layoutDependency={phase}
          initial={{ opacity: 0 }}
          animate={{ opacity: shown ? 1 : 0 }}
          // Fades in while the card grows (a moment after the circle starts fading out).
          transition={{ ...spring.smooth, opacity: shown ? { duration: 0.25, delay: 0.05 } : { duration: 0.2 } }}
          inert={!shown}
          style={shrinkTo ? { width: shrinkTo.contentWidth } : undefined}
          className={`relative flex shrink-0 flex-col gap-3 p-4 ${shrinkTo ? '' : 'w-full'}`}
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
          <Button fullWidth onPress={close}>
            Done
          </Button>
        </motion.div>
      </motion.div>
    </div>,
    document.body,
  )
}
