import { ClockArrowRotateLeft, Gear, LayoutList, ListUl } from '@gravity-ui/icons'
import type { ComponentType, SVGProps } from 'react'

export interface Tab {
  path: string
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
}

/**
 * Bottom-navigation tabs, in display order. The order also drives page-transition
 * direction: moving to a tab further right slides content in from the right.
 */
export const TABS: Tab[] = [
  { path: '/workouts', label: 'Workouts', Icon: LayoutList },
  { path: '/exercises', label: 'Exercises', Icon: ListUl },
  { path: '/history', label: 'History', Icon: ClockArrowRotateLeft },
  { path: '/settings', label: 'Settings', Icon: Gear },
]

/** Index of the tab that owns `pathname` (also matches nested paths like /workouts/3). -1 if none. */
export function tabIndexOf(pathname: string): number {
  return TABS.findIndex((t) => pathname === t.path || pathname.startsWith(`${t.path}/`))
}

/** true on a tab's own page (e.g. /workouts), false on pages below it (e.g. /workouts/3). */
export function isTabRoot(pathname: string): boolean {
  return TABS.some((t) => pathname === t.path)
}

/** How many levels deep a path is: /workouts = 1, /workouts/3 = 2. */
export function pathDepth(pathname: string): number {
  return pathname.split('/').filter(Boolean).length
}

/**
 * Navigation state meaning "only update the URL, keep the page on screen" (no page
 * transition). Pass it as `navigate(path, { replace: true, state: KEEP_VIEW })`.
 */
export const KEEP_VIEW = { keepView: true } as const

export function isKeepView(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'keepView' in state
}
