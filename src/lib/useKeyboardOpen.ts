import { useEffect, useState } from 'react'

const TEXT_INPUT = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable=true]'

/** The page gets at least this much shorter when the on-screen keyboard opens. */
const KEYBOARD_MIN_PX = 120

/**
 * true while the on-screen keyboard is (most likely) up. Browsers don't expose that directly, so:
 * - a text field getting focus counts as open right away (no waiting for the keyboard to slide up);
 * - after that, the page height decides: with `interactive-widget=resizes-content` the page
 *   shrinks while the keyboard is up, so closing it (back button) while the field keeps its
 *   focus — blinking cursor, no keyboard — counts as closed, and tapping the field again as open.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    // The tallest the page has been at this width = its height without a keyboard.
    let width = window.innerWidth
    let fullHeight = window.innerHeight
    const focused = () => document.activeElement?.matches(TEXT_INPUT) ?? false

    const onFocusChange = () => setOpen(focused())
    const onResize = () => {
      if (window.innerWidth !== width) {
        // Rotated: start over (the keyboard may be up right now, so this is only a first guess).
        width = window.innerWidth
        fullHeight = window.innerHeight
      }
      fullHeight = Math.max(fullHeight, window.innerHeight)
      if (focused()) setOpen(window.innerHeight < fullHeight - KEYBOARD_MIN_PX)
    }

    // focusin/focusout bubble (unlike focus/blur), so one listener on document sees every field.
    document.addEventListener('focusin', onFocusChange)
    document.addEventListener('focusout', onFocusChange)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('focusin', onFocusChange)
      document.removeEventListener('focusout', onFocusChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return open
}
