import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import * as Y from 'yjs'
import { socket } from '../socket.js'
import { getColorIndex, getParticipantColor } from '../utils/colors.js'
import { getUsername } from '../utils/username.js'
import CodeEditor from '../components/CodeEditor.jsx'
import LanguageSelector from '../components/LanguageSelector.jsx'
import ParticipantsList from '../components/ParticipantsList.jsx'
import ChatPanel from '../components/ChatPanel.jsx'

const FILE_EXTENSIONS = {
  javascript: 'js',
  python: 'py',
  java: 'java',
}

const EXTENSION_TO_LANGUAGE = {
  js: 'javascript',
  py: 'python',
  java: 'java',
}

// Texte de l'indicateur de sauvegarde selon l'état
const SAVE_LABELS = {
  saving: 'Sauvegarde…',
  saved: '✓ Sauvegardé',
  error: '⚠ Erreur de sauvegarde',
}

// Page de la salle de collaboration : /room/:roomId
// Synchronisation CRDT (Yjs) + curseurs distants + pointeurs souris en temps réel.
function RoomPage() {
  const { roomId: rawRoomId } = useParams()
  const roomId = rawRoomId.toUpperCase()
  const navigate = useNavigate()
  const username = getUsername()

  // status : 'loading' (en attente du serveur), 'ready' (salle chargée) ou 'error'
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [language, setLanguage] = useState('javascript')
  const [yText, setYText] = useState(null)
  const [participants, setParticipants] = useState([])
  const [connected, setConnected] = useState(false)
  const [socketId, setSocketId] = useState(null)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [copied, setCopied] = useState(false)
  const [remoteCursors, setRemoteCursors] = useState({})
  const [remoteMice, setRemoteMice] = useState({})
  const [typingUser, setTypingUser] = useState('')
  const [messages, setMessages] = useState([])
  const [notifications, setNotifications] = useState([])
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
  )

  const ydocRef = useRef(null)
  const typingTimerRef = useRef(null)
  const editorAreaRef = useRef(null)
  const fileInputRef = useRef(null)
  const lastMouseEmitRef = useRef(0)

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
    localStorage.setItem('theme', theme)
  }, [theme])

  // Connexion à la salle et écoute des événements du serveur
  useEffect(() => {
    if (!username) return

    function onConnect() {
      setConnected(true)
      setSocketId(socket.id)
      socket.emit('join-room', { roomId, username })
    }

    function onDisconnect() {
      setConnected(false)
    }

    // État initial de la salle (ou reconnexion après coupure réseau).
    // Si un Y.Doc existe déjà, on fusionne les modifications locales faites hors ligne
    // avec l'état du serveur au lieu d'écraser le document.
    function onRoomState(state) {
      if (ydocRef.current) {
        if (state.yjsState) {
          Y.applyUpdate(ydocRef.current, new Uint8Array(state.yjsState), 'remote')
        }
        const mergedUpdate = Y.encodeStateAsUpdate(ydocRef.current)
        socket.emit('yjs-update', { roomId, update: Array.from(mergedUpdate) })
        setLanguage(state.language)
        setStatus('ready')
        setSaveStatus('saved')
        return
      }

      const ydoc = new Y.Doc()
      if (state.yjsState) {
        Y.applyUpdate(ydoc, new Uint8Array(state.yjsState), 'remote')
      } else if (state.code) {
        ydoc.transact(() => {
          ydoc.getText('monaco').insert(0, state.code)
        }, 'remote')
      }

      // Chaque frappe locale produit une mise à jour Yjs envoyée au serveur
      ydoc.on('update', (update, origin) => {
        if (origin === 'remote') return
        setSaveStatus('saving')
        if (socket.connected) {
          socket.emit('yjs-update', { roomId, update: Array.from(update) })
        }
      })

      ydocRef.current = ydoc
      setYText(ydoc.getText('monaco'))
      setLanguage(state.language)
      setStatus('ready')
      setSaveStatus('saved')
    }

    // Mise à jour CRDT reçue d'un autre participant
    function onRemoteYjsUpdate(data) {
      if (!ydocRef.current || !data?.update) return
      Y.applyUpdate(ydocRef.current, new Uint8Array(data.update), 'remote')
      setSaveStatus('saving')
      if (data.username) {
        setTypingUser(data.username)
        clearTimeout(typingTimerRef.current)
        typingTimerRef.current = setTimeout(() => setTypingUser(''), 1500)
      }
    }

    function onRemoteLanguageChange(data) {
      setLanguage(data.language)
      setSaveStatus('saving')
    }

    function onRemoteCursorChange(data) {
      setRemoteCursors((prev) => ({
        ...prev,
        [data.id]: {
          id: data.id,
          username: data.username,
          colorIndex: getColorIndex(data.id),
          position: data.position,
        },
      }))
    }

    function onRemoteMouseMove(data) {
      setRemoteMice((prev) => ({
        ...prev,
        [data.id]: {
          id: data.id,
          username: data.username,
          color: getParticipantColor(data.id),
          x: data.x,
          y: data.y,
        },
      }))
    }

    function onParticipantsUpdate(list) {
      setParticipants(list)
      const activeIds = new Set(list.map((p) => p.id))
      setRemoteCursors((prev) => {
        const next = {}
        for (const [id, cursor] of Object.entries(prev)) {
          if (activeIds.has(id)) next[id] = cursor
        }
        return next
      })
      setRemoteMice((prev) => {
        const next = {}
        for (const [id, mouse] of Object.entries(prev)) {
          if (activeIds.has(id)) next[id] = mouse
        }
        return next
      })
    }

    function onSaveStatus(data) {
      setSaveStatus(data.status)
    }

    function onRoomError(data) {
      setError(data.message)
      setStatus('error')
    }

    function onChatMessage(msg) {
      setMessages((prev) => [...prev.slice(-99), msg])
    }

    function onRoomNotification(data) {
      const id = `${Date.now()}-${Math.random()}`
      setNotifications((prev) => [...prev, { id, message: data.message }])
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id))
      }, 3000)
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('room-state', onRoomState)
    socket.on('yjs-update', onRemoteYjsUpdate)
    socket.on('language-change', onRemoteLanguageChange)
    socket.on('cursor-change', onRemoteCursorChange)
    socket.on('mouse-move', onRemoteMouseMove)
    socket.on('participants-update', onParticipantsUpdate)
    socket.on('chat-message', onChatMessage)
    socket.on('room-notification', onRoomNotification)
    socket.on('room-error', onRoomError)
    socket.on('save-status', onSaveStatus)
    socket.connect()

    return () => {
      clearTimeout(typingTimerRef.current)
      ydocRef.current?.destroy()
      ydocRef.current = null
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('room-state', onRoomState)
      socket.off('yjs-update', onRemoteYjsUpdate)
      socket.off('language-change', onRemoteLanguageChange)
      socket.off('cursor-change', onRemoteCursorChange)
      socket.off('mouse-move', onRemoteMouseMove)
      socket.off('participants-update', onParticipantsUpdate)
      socket.off('chat-message', onChatMessage)
      socket.off('room-notification', onRoomNotification)
      socket.off('room-error', onRoomError)
      socket.off('save-status', onSaveStatus)
      socket.disconnect()
    }
  }, [roomId, username])

  function handleLanguageChange(newLanguage) {
    setLanguage(newLanguage)
    setSaveStatus('saving')
    socket.emit('language-change', { roomId, language: newLanguage })
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Presse-papiers indisponible (ex. contexte non sécurisé)
    }
  }

  function handleCursorChange(position) {
    socket.emit('cursor-change', { roomId, position })
  }

  function handleMouseMove(event) {
    const now = Date.now()
    if (now - lastMouseEmitRef.current < 40) return
    lastMouseEmitRef.current = now

    const rect = editorAreaRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return

    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
    socket.emit('mouse-move', { roomId, x, y })
  }

  function handleDownload() {
    const currentCode = yText ? yText.toString() : ''
    const ext = FILE_EXTENSIONS[language] ?? 'txt'
    const blob = new Blob([currentCode], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `code-${roomId}.${ext}`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !yText) return

    const content = await file.text()
    if (content.length > 100_000) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    const detectedLang = EXTENSION_TO_LANGUAGE[ext]
    if (detectedLang && detectedLang !== language) {
      handleLanguageChange(detectedLang)
    }

    // Origine 'import' : met à jour Monaco ET déclenche l'envoi Yjs aux autres
    yText.doc.transact(() => {
      yText.delete(0, yText.length)
      yText.insert(0, content)
    }, 'import')
  }

  function handleSendMessage(text) {
    socket.emit('chat-message', { roomId, text })
  }

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  function handleLeave() {
    navigate('/')
  }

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
          <button type="button" className="topbar-btn" onClick={handleCopyLink}>
            {copied ? '✓ Lien copié' : 'Copier le lien'}
          </button>
        </span>
        <span className={`connection-status ${connected ? 'online' : 'offline'}`}>
          {connected ? '● Connecté' : '● Déconnecté'}
        </span>
        <span className={`save-status ${saveStatus}`}>{SAVE_LABELS[saveStatus]}</span>
        <div className="topbar-actions">
          <LanguageSelector language={language} onChange={handleLanguageChange} />
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.py,.java,.txt"
            hidden
            onChange={handleImportFile}
          />
          <button
            type="button"
            className="topbar-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Importer
          </button>
          <button type="button" className="topbar-btn" onClick={handleDownload}>
            Télécharger
          </button>
          <button type="button" className="topbar-btn" onClick={handleToggleTheme}>
            {theme === 'light' ? '🌙 Sombre' : '☀️ Clair'}
          </button>
          <button type="button" className="topbar-btn topbar-btn-leave" onClick={handleLeave}>
            Quitter
          </button>
        </div>
      </header>

      <div className="room-body">
        <main className="editor-area" ref={editorAreaRef} onMouseMove={handleMouseMove}>
          <CodeEditor
            language={language}
            theme={theme === 'light' ? 'vs' : 'vs-dark'}
            yText={yText}
            onCursorChange={handleCursorChange}
            remoteCursors={Object.values(remoteCursors)}
          />
          {notifications.length > 0 && (
            <div className="toast-container" aria-live="polite">
              {notifications.map((n) => (
                <div key={n.id} className="toast">
                  {n.message}
                </div>
              ))}
            </div>
          )}
          {Object.values(remoteMice).map((mouse) => (
            <div
              key={mouse.id}
              className="remote-mouse"
              style={{
                left: `${mouse.x * 100}%`,
                top: `${mouse.y * 100}%`,
              }}
            >
              <svg
                className="remote-mouse-arrow"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  d="M1 1l5 13 2.2-4.8L13 7 1 1z"
                  fill={mouse.color}
                  stroke="#1e1e1e"
                  strokeWidth="1.2"
                />
              </svg>
              <span className="remote-mouse-label" style={{ background: mouse.color }}>
                {mouse.username}
              </span>
            </div>
          ))}
        </main>
        <aside className="sidebar">
          <ParticipantsList
            participants={participants}
            currentId={socketId}
            typingUser={typingUser}
          />
          <ChatPanel
            messages={messages}
            currentId={socketId}
            onSendMessage={handleSendMessage}
          />
        </aside>
      </div>
    </div>
  )
}

export default RoomPage
