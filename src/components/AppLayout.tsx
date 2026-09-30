import { AnimatedOutlet } from './AnimatedOutlet'
import { BottomNav } from './BottomNav'

/** App frame: the current page fills the screen above a fixed bottom tab bar. */
export function AppLayout() {
  return (
    <div className="mx-auto flex h-full max-w-lg flex-col">
      {/* `relative` + `overflow-hidden`: pages are absolutely positioned inside and slide within this box. */}
      <main className="relative flex-1 overflow-hidden">
        <AnimatedOutlet />
      </main>
      <BottomNav />
    </div>
  )
}
