import { useEffect, useState } from 'react'

const TEXT_INPUT = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable=true]'

/**
 * true while a text field has focus — on a phone that's when the on-screen keyboard is up.
 * (Browsers don't expose "keyboard open" directly; focus is the reliable signal.)
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const update = () => setOpen(document.activeElement?.matches(TEXT_INPUT) ?? false)
    // focusin/focusout bubble (unlike focus/blur), so one listener on document sees every field.
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
    }
  }, [])

  return open
}
