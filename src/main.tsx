import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { spring } from './lib/motion.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": honour the OS "reduce animations" setting app-wide. */}
    <MotionConfig reducedMotion="user" transition={spring.snappy}>
      <App />
    </MotionConfig>
  </StrictMode>,
)
