import { AnimatedOutlet } from './AnimatedOutlet'
import { BottomNav } from './BottomNav'

/** App frame: the current page fills the whole screen; the tab bar floats on top of it. */
export function AppLayout() {
  return (
    <div className="relative mx-auto h-full max-w-lg">
      {/* `overflow-hidden`: pages are absolutely positioned inside and slide within this box. */}
      <main className="absolute inset-0 overflow-hidden">
        <AnimatedOutlet />
      </main>
      <BottomNav />
    </div>
  )
}
