import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import LoginGate from './components/LoginGate'
import { DraftProvider } from './store'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <DraftProvider>
        <LoginGate>
          <App />
        </LoginGate>
      </DraftProvider>
    </BrowserRouter>
  </StrictMode>,
)
