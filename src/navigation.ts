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
