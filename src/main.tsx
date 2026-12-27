import 'virtual:palette.css'
import './theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Examples } from './Examples'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Examples />
  </StrictMode>,
)
