import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './monaco-setup.js' // doit être importé avant l'affichage de l'éditeur
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter active le routage basé sur l'adresse du navigateur */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
