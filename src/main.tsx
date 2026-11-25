import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installPlatformApi } from '@/lib/platform/install'
import './styles/globals.css'

installPlatformApi()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
