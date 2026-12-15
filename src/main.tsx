import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import LoginGate from './components/LoginGate'
import { DraftProvider } from './store'
import { ToastProvider } from './lib/toast'
import { applyReduceMotion, readReduceMotion } from './lib/prefs'
import './index.css'

applyReduceMotion(readReduceMotion())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <DraftProvider>
          <LoginGate>
            <App />
          </LoginGate>
        </DraftProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
