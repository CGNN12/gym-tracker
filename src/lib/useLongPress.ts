import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

/** How long (ms) a press must be held. */
const DELAY_MS = 450
/** Finger movement (px) that cancels the press, e.g. when the user starts scrolling. */
const MOVE_TOLERANCE = 10

/** Blocks the browser's touch scrolling (used while a long-press drag is in progress). */
const preventScroll = (e: TouchEvent) => e.preventDefault()

/**
 * Detects a press-and-hold on an element. Spread the returned handlers onto it.
 *
 * - Moving the finger (scrolling) or lifting it early cancels the press.
 * - `onLongPress` receives the element and the original pointerdown event, so a drag can
 *   be started from it (e.g. `dragControls.start(event)`).
 * - Once the press fires, touch scrolling is blocked until the finger lifts, so the
 *   finger can keep moving (dragging) without the page scrolling instead.
 * - The click that follows a successful long press is swallowed, so the element's
 *   normal tap action (e.g. opening a page) doesn't also run.
 * - The browser's own long-press menu (copy / open link…) is suppressed.
 */
export function useLongPress(onLongPress: (element: HTMLElement, event: globalThis.PointerEvent) => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      releaseScroll()
    },
    [],
  )

  function cancel() {
    window.clearTimeout(timer.current)
    start.current = null
  }

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      const element = e.currentTarget
      const nativeEvent = e.nativeEvent
      timer.current = window.setTimeout(() => {
        fired.current = true
        start.current = null
        // The finger hasn't moved, so the browser hasn't started scrolling yet and the
        // next touchmove can still be cancelled. Released on touchend/touchcancel.
        document.addEventListener('touchmove', preventScroll, { passive: false })
        document.addEventListener('touchend', releaseScroll)
        document.addEventListener('touchcancel', releaseScroll)
        onLongPress(element, nativeEvent)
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

function releaseScroll() {
  document.removeEventListener('touchmove', preventScroll)
  document.removeEventListener('touchend', releaseScroll)
  document.removeEventListener('touchcancel', releaseScroll)
}
