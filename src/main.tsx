import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/tokens.css'
import './styles/base.css'
import './styles/glass.css'
import './styles/app.css'
import './styles/liquid-glass.css'
import './styles/baseline.css'
import './styles/visual-2.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
