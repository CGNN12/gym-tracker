import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

/** How long (ms) a press must be held. */
const DELAY_MS = 450
/** Finger movement (px) that cancels the press, e.g. when the user starts scrolling. */
const MOVE_TOLERANCE = 10

/**
 * Detects a press-and-hold on an element. Spread the returned handlers onto it.
 *
 * - Moving the finger (scrolling) or lifting it early cancels the press.
 * - The click that follows a successful long press is swallowed, so the element's
 *   normal tap action (e.g. opening a page) doesn't also run.
 * - The browser's own long-press menu (copy / open link…) is suppressed.
 */
export function useLongPress(onLongPress: (element: HTMLElement) => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function cancel() {
    window.clearTimeout(timer.current)
    start.current = null
  }

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      const element = e.currentTarget
      timer.current = window.setTimeout(() => {
        fired.current = true
        start.current = null
        onLongPress(element)
      }, DELAY_MS)
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE) cancel()
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    // Fired when the browser takes over the gesture (e.g. it starts scrolling the page).
    onPointerCancel: cancel,
    onContextMenu(e: MouseEvent<HTMLElement>) {
      e.preventDefault()
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (fired.current) {
        e.preventDefault()
        e.stopPropagation()
        fired.current = false
      }
    },
  }
}
