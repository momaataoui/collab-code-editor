import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { socket } from '../socket.js'
import { getUsername } from '../utils/username.js'
import CodeEditor from '../components/CodeEditor.jsx'
import LanguageSelector from '../components/LanguageSelector.jsx'
import ParticipantsList from '../components/ParticipantsList.jsx'

// Texte de l'indicateur de sauvegarde selon l'état
const SAVE_LABELS = {
  saving: 'Sauvegarde…',
  saved: '✓ Sauvegardé',
  error: '⚠ Erreur de sauvegarde',
}

// Page de la salle de collaboration : /room/:roomId
// Étape 4 : le code, le langage et la liste des participants sont partagés
// en temps réel avec Socket.IO.
function RoomPage() {
  // useParams lit la partie variable de l'adresse : /room/K7M2QX -> roomId = "K7M2QX"
  const { roomId: rawRoomId } = useParams()
  const roomId = rawRoomId.toUpperCase()
  const username = getUsername()

  // status : 'loading' (en attente du serveur), 'ready' (salle chargée) ou 'error'
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [language, setLanguage] = useState('javascript')
  const [code, setCode] = useState('')
  const [participants, setParticipants] = useState([])
  const [connected, setConnected] = useState(false)
  const [socketId, setSocketId] = useState(null)
  // saveStatus : 'saving' (modifications en attente), 'saved' ou 'error'
  const [saveStatus, setSaveStatus] = useState('saved')

  // Connexion à la salle et écoute des événements du serveur
  useEffect(() => {
    if (!username) return

    // Appelé à la connexion ET à chaque reconnexion automatique :
    // après une coupure, le serveur nous a retiré de la salle, il faut la rejoindre à nouveau.
    function onConnect() {
      setConnected(true)
      setSocketId(socket.id)
      socket.emit('join-room', { roomId, username })
    }

    function onDisconnect() {
      setConnected(false)
    }

    // État actuel de la salle (code déjà tapé par les autres, langage)
    function onRoomState(state) {
      setCode(state.code)
      setLanguage(state.language)
      setStatus('ready')
      setSaveStatus('saved')
    }

    // Modification faite par un autre participant.
    // On met simplement à jour l'état React : l'éditeur affiche le nouveau code.
    // Anti-boucle : cette mise à jour NE repasse PAS par handleCodeChange,
    // donc elle n'est pas renvoyée au serveur (voir CodeEditor.jsx).
    function onRemoteCodeChange(data) {
      setCode(data.code)
      setSaveStatus('saving') // le serveur va sauvegarder cette modification
    }

    function onRemoteLanguageChange(data) {
      setLanguage(data.language)
      setSaveStatus('saving')
    }

    // Le serveur a écrit la salle dans MongoDB (ou a échoué)
    function onSaveStatus(data) {
      setSaveStatus(data.status)
    }

    function onRoomError(data) {
      setError(data.message)
      setStatus('error')
    }

    // On s'abonne aux événements AVANT d'ouvrir la connexion
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('room-state', onRoomState)
    socket.on('code-change', onRemoteCodeChange)
    socket.on('language-change', onRemoteLanguageChange)
    socket.on('participants-update', setParticipants)
    socket.on('room-error', onRoomError)
    socket.on('save-status', onSaveStatus)
    socket.connect()

    // Nettoyage quand on quitte la page : on se désabonne et on ferme la connexion.
    // Le serveur reçoit "disconnect" et prévient les autres participants.
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('room-state', onRoomState)
      socket.off('code-change', onRemoteCodeChange)
      socket.off('language-change', onRemoteLanguageChange)
      socket.off('participants-update', setParticipants)
      socket.off('room-error', onRoomError)
      socket.off('save-status', onSaveStatus)
      socket.disconnect()
    }
  }, [roomId, username])

  // Appelé uniquement quand L'UTILISATEUR tape dans l'éditeur
  function handleCodeChange(newCode) {
    setCode(newCode)
    setSaveStatus('saving')
    socket.emit('code-change', { roomId, code: newCode })
  }

  // Appelé uniquement quand L'UTILISATEUR change le langage dans la liste
  function handleLanguageChange(newLanguage) {
    setLanguage(newLanguage)
    setSaveStatus('saving')
    socket.emit('language-change', { roomId, language: newLanguage })
  }

  // Pas de pseudo (ex. : lien ouvert directement) -> retour à l'accueil,
  // avec l'identifiant de la salle pour pré-remplir le champ "Join Room".
  if (!username) {
    return <Navigate to="/" replace state={{ roomId }} />
  }

  if (status === 'error') {
    return (
      <div className="page-message">
        <p className="error-message">{error}</p>
        <Link to="/">Retour à l'accueil</Link>
      </div>
    )
  }

  if (status === 'loading') {
    return <p className="page-message">Connexion à la salle…</p>
  }

  return (
    <div className="editor-page">
      <header className="topbar">
        <h1 className="app-title">Collab Code Editor</h1>
        <span className="room-badge">
          Salle : <strong>{roomId}</strong>
        </span>
        <span className={`connection-status ${connected ? 'online' : 'offline'}`}>
          {connected ? '● Connecté' : '● Déconnecté'}
        </span>
        <span className={`save-status ${saveStatus}`}>{SAVE_LABELS[saveStatus]}</span>
        <LanguageSelector language={language} onChange={handleLanguageChange} />
      </header>

      <div className="room-body">
        <main className="editor-area">
          <CodeEditor language={language} code={code} onChange={handleCodeChange} />
        </main>
        <ParticipantsList participants={participants} currentId={socketId} />
      </div>
    </div>
  )
}

export default RoomPage
