import { useState } from 'react'
import CodeEditor from './components/CodeEditor.jsx'
import LanguageSelector from './components/LanguageSelector.jsx'

// Étape 2 : page de l'éditeur (sans salle ni temps réel pour l'instant).
// À l'étape 3, cette page deviendra la "salle de collaboration",
// et une page d'accueil (Create Room / Join Room) sera ajoutée avant.
function App() {
  // État de la page :
  // - language : le langage choisi dans la liste déroulante
  // - code     : le contenu de l'éditeur (sera envoyé aux autres avec Socket.IO à l'étape 4)
  const [language, setLanguage] = useState('javascript')
  const [code, setCode] = useState("console.log('Hello World');\n")

  return (
    <div className="editor-page">
      <header className="topbar">
        <h1 className="app-title">Collab Code Editor</h1>
        <LanguageSelector language={language} onChange={setLanguage} />
      </header>

      <main className="editor-area">
        <CodeEditor language={language} code={code} onChange={setCode} />
      </main>
    </div>
  )
}

export default App
