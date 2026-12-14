import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './monaco-setup.js' // doit être importé avant l'affichage de l'éditeur
import './index.css'
import App from './App.jsx'

// Apply the persisted light/dark theme before first paint to prevent a theme flash.
document.documentElement.classList.toggle('theme-light', localStorage.getItem('theme') === 'light')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter active le routage basé sur l'adresse du navigateur */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
