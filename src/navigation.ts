import { ClockArrowRotateLeft, Gear, LayoutList, ListUl } from '@gravity-ui/icons'
import type { ComponentType, SVGProps } from 'react'

export interface Tab {
  path: string
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
}

/**
 * Tab pages, left to right. The order drives page-transition direction: moving to a tab
 * further right slides content in from the right. Settings is the rightmost page, but it
 * isn't in the tab bar (it's opened from the + menu, see NAV_TABS).
 */
export const TABS: Tab[] = [
  { path: '/workouts', label: 'Workouts', Icon: LayoutList },
  { path: '/exercises', label: 'Exercises', Icon: ListUl },
  { path: '/history', label: 'History', Icon: ClockArrowRotateLeft },
  { path: '/settings', label: 'Settings', Icon: Gear },
]

/** The tabs shown in the bottom bar's capsule. */
export const NAV_TABS = TABS.filter((t) => t.path !== '/settings')

/** Router state for /exercises: open the "new exercise" sheet as the page appears. */
export const NEW_EXERCISE = { newExercise: true } as const

export function isNewExercise(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'newExercise' in state
}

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
