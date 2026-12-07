import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { getRoom } from '../api/rooms.js'
import { getUsername } from '../utils/username.js'
import CodeEditor from '../components/CodeEditor.jsx'
import LanguageSelector from '../components/LanguageSelector.jsx'

// Page de la salle de collaboration : /room/:roomId
// Étape 3 : charge la salle depuis l'API et affiche l'éditeur.
// Étape 4 : les modifications seront partagées en temps réel avec Socket.IO.
function RoomPage() {
  // useParams lit la partie variable de l'adresse : /room/K7M2QX -> roomId = "K7M2QX"
  const { roomId } = useParams()
  const username = getUsername()

  // status : 'loading' (chargement), 'ready' (salle trouvée) ou 'error'
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [language, setLanguage] = useState('javascript')
  const [code, setCode] = useState('')

  // Charge la salle depuis le backend quand la page s'ouvre (ou si roomId change)
  useEffect(() => {
    if (!username) return

    // "ignore" évite de mettre à jour l'état si la page a été quittée entre-temps
    let ignore = false

    getRoom(roomId)
      .then((room) => {
        if (ignore) return
        setCode(room.code)
        setLanguage(room.language)
        setStatus('ready')
      })
      .catch((err) => {
        if (ignore) return
        setError(err.message)
        setStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [roomId, username])

  // Pas de pseudo (ex. : lien ouvert directement) -> retour à l'accueil,
  // avec l'identifiant de la salle pour pré-remplir le champ "Join Room".
  if (!username) {
    return <Navigate to="/" replace state={{ roomId }} />
  }

  if (status === 'loading') {
    return <p className="page-message">Chargement de la salle…</p>
  }

  if (status === 'error') {
    return (
      <div className="page-message">
        <p className="error-message">{error}</p>
        <Link to="/">Retour à l'accueil</Link>
      </div>
    )
  }

  return (
    <div className="editor-page">
      <header className="topbar">
        <h1 className="app-title">Collab Code Editor</h1>
        <span className="room-badge">
          Salle : <strong>{roomId}</strong>
        </span>
        <LanguageSelector language={language} onChange={setLanguage} />
      </header>

      <main className="editor-area">
        <CodeEditor language={language} code={code} onChange={setCode} />
      </main>
    </div>
  )
}

export default RoomPage
