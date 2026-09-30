import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import { requestPersistentStorage } from './db/db.ts'
import './index.css'
import { spring } from './lib/motion.ts'

// Fire-and-forget: the result doesn't change how the app behaves.
requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": honour the OS "reduce animations" setting app-wide. */}
    <BrowserRouter>
      <MotionConfig reducedMotion="user" transition={spring.snappy}>
        <App />
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>,
)
