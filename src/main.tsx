import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, createRoutesFromElements, RouterProvider } from 'react-router'
import { appRoutes } from './App.tsx'
import { requestPersistentStorage } from './db/db.ts'
import './index.css'
import { spring } from './lib/motion.ts'
import { initSync } from './sync/sync.ts'

// Fire-and-forget: the result doesn't change how the app behaves.
requestPersistentStorage()
// Syncs with the cloud on open, on sign-in and when back online (skipped while signed out).
initSync()

// A data router (instead of <BrowserRouter>) is required for useBlocker.
const router = createBrowserRouter(createRoutesFromElements(appRoutes))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": honour the OS "reduce animations" setting app-wide. */}
    <MotionConfig reducedMotion="user" transition={spring.snappy}>
      <RouterProvider router={router} />
    </MotionConfig>
  </StrictMode>,
)
