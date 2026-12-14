import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import * as Y from 'yjs'
import { socket } from '../socket.js'
import { getAuthUser, getToken } from '../utils/auth.js'
import { getColorIndex, getParticipantColor } from '../utils/colors.js'
import { getUsername } from '../utils/username.js'
import ChatPanel from '../components/ChatPanel.jsx'
import CodeEditor from '../components/CodeEditor.jsx'
import ConsolePanel from '../components/ConsolePanel.jsx'
import HistoryPanel from '../components/HistoryPanel.jsx'
import LanguageSelector from '../components/LanguageSelector.jsx'
import ParticipantsList from '../components/ParticipantsList.jsx'
import {
  BrandIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  FileCodeIcon,
  HistoryIcon,
  LogOutIcon,
  MoonIcon,
  PlayIcon,
  PlusIcon,
  SunIcon,
  TerminalIcon,
  UploadIcon,
} from '../components/Icons.jsx'

const EXTENSION_TO_LANGUAGE = {
  js: 'javascript',
  mjs: 'javascript',
  py: 'python',
  java: 'java',
}

const SAVE_LABELS = {
  saving: 'Sauvegarde…',
  saved: 'Sauvegardé',
  error: 'Erreur de sauvegarde',
}

const MIN_SIDEBAR_WIDTH = 180
const MAX_SIDEBAR_WIDTH = 520
const DEFAULT_SIDEBAR_WIDTH = 240

/**
 * Reads the persisted sidebar width from localStorage and clamps it
 * within [MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH].
 */
function readInitialSidebarWidth() {
  const saved = Number(localStorage.getItem('sidebarWidth'))
  if (!Number.isFinite(saved) || saved <= 0) return DEFAULT_SIDEBAR_WIDTH
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, saved))
}

function RoomPage() {
  const { roomId: rawRoomId } = useParams()
  const roomId = rawRoomId.toUpperCase()
  const navigate = useNavigate()
  const username = getAuthUser()?.username || getUsername()

  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [roomName, setRoomName] = useState('')
  const [role, setRole] = useState('editor')

  const [files, setFiles] = useState([{ name: 'main.js', language: 'javascript' }])
  const [activeFileName, setActiveFileName] = useState('main.js')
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

  const [showConsole, setShowConsole] = useState(false)
  const [consoleOutput, setConsoleOutput] = useState(null)
  const [consoleRunning, setConsoleRunning] = useState(null)

  const [showHistory, setShowHistory] = useState(false)
  const [versions, setVersions] = useState([])

  const [creatingFile, setCreatingFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')

  const [theme, setTheme] = useState(() =>
    localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
  )
  const [sidebarWidth, setSidebarWidth] = useState(readInitialSidebarWidth)
  const [isResizingSidebar, setIsResizingSidebar] = useState(false)

  const ydocRef = useRef(null)
  const typingTimerRef = useRef(null)
  const editorAreaRef = useRef(null)
  const roomBodyRef = useRef(null)
  const fileInputRef = useRef(null)
  const lastMouseEmitRef = useRef(0)

  const canEdit = role === 'host' || role === 'editor'
  const activeFile = files.find((f) => f.name === activeFileName) || files[0]
  const activeLanguage = activeFile?.language || 'javascript'

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('sidebarWidth', String(sidebarWidth))
  }, [sidebarWidth])

  useEffect(() => {
    document.body.classList.toggle('resizing-sidebar', isResizingSidebar)
    return () => {
      document.body.classList.remove('resizing-sidebar')
    }
  }, [isResizingSidebar])

  // Met à jour yText quand l'utilisateur change d'onglet de fichier
  useEffect(() => {
    if (ydocRef.current && activeFile?.name) {
      setYText(ydocRef.current.getText(`file:${activeFile.name}`))
    }
  }, [activeFile?.name])

  useEffect(() => {
    if (!username) return

    function onConnect() {
      setConnected(true)
      setSocketId(socket.id)
      socket.emit('join-room', {
        roomId,
        username,
        token: getToken(),
      })
    }

    function onDisconnect() {
      setConnected(false)
    }

    function onRoomState(state) {
      const nextFiles =
        Array.isArray(state.files) && state.files.length > 0
          ? state.files
          : [{ name: 'main.js', language: state.language || 'javascript' }]

      setRoomName(state.name || roomId)
      if (state.role) setRole(state.role)
      setFiles(nextFiles)
      setVersions(state.versions || [])

      if (ydocRef.current) {
        if (state.yjsState) {
          Y.applyUpdate(ydocRef.current, new Uint8Array(state.yjsState), 'remote')
        }
        const mergedUpdate = Y.encodeStateAsUpdate(ydocRef.current)
        socket.emit('yjs-update', { roomId, update: Array.from(mergedUpdate) })
        setStatus('ready')
        setSaveStatus('saved')
        return
      }

      const ydoc = new Y.Doc()
      if (state.yjsState) {
        Y.applyUpdate(ydoc, new Uint8Array(state.yjsState), 'remote')
      } else if (state.code) {
        ydoc.transact(() => {
          ydoc.getText(`file:${nextFiles[0].name}`).insert(0, state.code)
        }, 'remote')
      }

      ydoc.on('update', (update, origin) => {
        if (origin === 'remote') return
        setSaveStatus('saving')
        if (socket.connected) {
          socket.emit('yjs-update', { roomId, update: Array.from(update) })
        }
      })

      ydocRef.current = ydoc
      setActiveFileName(nextFiles[0].name)
      setYText(ydoc.getText(`file:${nextFiles[0].name}`))
      setStatus('ready')
      setSaveStatus('saved')
    }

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

    function onFilesUpdate(data) {
      if (!Array.isArray(data?.files) || data.files.length === 0) return
      setFiles(data.files)
      setActiveFileName((prev) =>
        data.files.some((f) => f.name === prev) ? prev : data.files[0].name
      )
    }

    function onRoomSync(data) {
      if (!ydocRef.current) return
      if (data.yjsState) {
        Y.applyUpdate(ydocRef.current, new Uint8Array(data.yjsState), 'remote')
      }
      if (Array.isArray(data.files) && data.files.length > 0) {
        setFiles(data.files)
        setActiveFileName(data.files[0].name)
        setYText(ydocRef.current.getText(`file:${data.files[0].name}`))
      }
      setSaveStatus('saved')
    }

    function onVersionsUpdate(data) {
      if (Array.isArray(data?.versions)) setVersions(data.versions)
    }

    function onRoleUpdate(data) {
      if (data?.role) setRole(data.role)
    }

    function onConsoleRunning(data) {
      setShowConsole(true)
      setConsoleRunning(data)
    }

    function onConsoleOutput(data) {
      setShowConsole(true)
      setConsoleRunning(null)
      setConsoleOutput(data)
    }

    function onRemoteCursorChange(data) {
      setRemoteCursors((prev) => ({
        ...prev,
        [data.id]: {
          id: data.id,
          username: data.username,
          colorIndex: getColorIndex(data.id),
          position: data.position,
          fileName: data.fileName,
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
    socket.on('files-update', onFilesUpdate)
    socket.on('room-sync', onRoomSync)
    socket.on('versions-update', onVersionsUpdate)
    socket.on('role-update', onRoleUpdate)
    socket.on('console-running', onConsoleRunning)
    socket.on('console-output', onConsoleOutput)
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
      socket.off('files-update', onFilesUpdate)
      socket.off('room-sync', onRoomSync)
      socket.off('versions-update', onVersionsUpdate)
      socket.off('role-update', onRoleUpdate)
      socket.off('console-running', onConsoleRunning)
      socket.off('console-output', onConsoleOutput)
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
    if (!canEdit) return
    setSaveStatus('saving')
    socket.emit('language-change', {
      roomId,
      fileName: activeFile?.name,
      language: newLanguage,
    })
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Presse-papiers indisponible
    }
  }

  function handleCursorChange(position) {
    socket.emit('cursor-change', { roomId, position, fileName: activeFile?.name })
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

  function handleRunCode() {
    if (!canEdit || !yText) return
    setShowConsole(true)
    socket.emit('run-code', {
      roomId,
      language: activeLanguage,
      code: yText.toString(),
    })
  }

  function handleCreateFile(event) {
    event.preventDefault()
    const name = newFileName.trim()
    if (!name || !canEdit) return
    const ext = name.split('.').pop()?.toLowerCase()
    const language = EXTENSION_TO_LANGUAGE[ext] || activeLanguage
    socket.emit('file-create', { roomId, name, language })
    setNewFileName('')
    setCreatingFile(false)
    setActiveFileName(name)
  }

  function handleDeleteFile(name) {
    if (!canEdit || files.length <= 1) return
    socket.emit('file-delete', { roomId, name })
  }

  function handleDownload() {
    const currentCode = yText ? yText.toString() : ''
    const blob = new Blob([currentCode], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = activeFile?.name || `code-${roomId}.txt`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !yText || !canEdit) return

    const content = await file.text()
    if (content.length > 100_000) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    const detectedLang = EXTENSION_TO_LANGUAGE[ext]
    if (detectedLang && detectedLang !== activeLanguage) {
      handleLanguageChange(detectedLang)
    }

    yText.doc.transact(() => {
      yText.delete(0, yText.length)
      yText.insert(0, content)
    }, 'import')
  }

  function handleSendMessage(text) {
    socket.emit('chat-message', { roomId, text })
  }

  function handlePermissionChange(targetSocketId, nextRole) {
    socket.emit('permission-change', { roomId, targetSocketId, role: nextRole })
  }

  function handleSaveVersion(label) {
    socket.emit('version-save', { roomId, label })
  }

  function handleRestoreVersion(versionId) {
    socket.emit('version-restore', { roomId, versionId })
    setShowHistory(false)
  }

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  /**
   * Computes and clamps the sidebar width from the horizontal pointer position
   * while reserving at least 240px for the editor column.
   */
  function updateSidebarWidthFromPointer(clientX) {
    const bodyRect = roomBodyRef.current?.getBoundingClientRect()
    const rightEdge = bodyRect ? bodyRect.right : window.innerWidth
    const maxAllowed = bodyRect
      ? Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, bodyRect.width - 240))
      : MAX_SIDEBAR_WIDTH
    const nextWidth = Math.round(
      Math.min(maxAllowed, Math.max(MIN_SIDEBAR_WIDTH, rightEdge - clientX))
    )
    setSidebarWidth(nextWidth)
  }

  // Captures pointer events on the separator so dragging remains smooth over Monaco.
  function handleResizePointerDown(event) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsResizingSidebar(true)
  }

  function handleResizePointerMove(event) {
    if (!isResizingSidebar) return
    updateSidebarWidthFromPointer(event.clientX)
  }

  function handleResizePointerEnd(event) {
    if (!isResizingSidebar) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsResizingSidebar(false)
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

  const visibleCursors = Object.values(remoteCursors).filter(
    (c) => !c.fileName || c.fileName === activeFile?.name
  )

  return (
    <div className="editor-page">
      <header className="topbar">
        <div className="topbar-left">
          <div className="topbar-brand">
            <span className="brand-mark">
              <BrandIcon size={15} />
            </span>
            <h1 className="app-title" title={roomName}>
              {roomName || 'Collab Code Editor'}
            </h1>
          </div>

          <span className="room-badge">
            <span>Salle</span>
            <strong>{roomId}</strong>
            <button
              type="button"
              className="topbar-btn room-copy-btn"
              onClick={handleCopyLink}
              title="Copier le lien de la salle"
            >
              {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </span>

          <div className="status-group">
            <span className={`connection-status ${connected ? 'online' : 'offline'}`}>
              <span className="status-dot" aria-hidden="true" />
              {connected ? 'Connecté' : 'Déconnecté'}
            </span>
            {SAVE_LABELS[saveStatus] && (
              <span className={`save-status ${saveStatus}`}>{SAVE_LABELS[saveStatus]}</span>
            )}
          </div>
        </div>

        <div className="topbar-actions">
          <LanguageSelector language={activeLanguage} onChange={handleLanguageChange} />
          {canEdit && (
            <button type="button" className="topbar-btn btn-run" onClick={handleRunCode}>
              <PlayIcon size={12} />
              Exécuter
            </button>
          )}
          <button
            type="button"
            className={`topbar-btn ${showHistory ? 'is-active' : ''}`}
            onClick={() => setShowHistory((v) => !v)}
          >
            <HistoryIcon size={13} />
            Versions
          </button>
          <button
            type="button"
            className={`topbar-btn ${showConsole ? 'is-active' : ''}`}
            onClick={() => setShowConsole((v) => !v)}
          >
            <TerminalIcon size={13} />
            Console
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.py,.java,.txt"
            hidden
            onChange={handleImportFile}
          />
          {canEdit && (
            <button
              type="button"
              className="topbar-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon size={13} />
              Importer
            </button>
          )}
          <button type="button" className="topbar-btn" onClick={handleDownload}>
            <DownloadIcon size={13} />
            Télécharger
          </button>
          <button type="button" className="topbar-btn topbar-btn-theme" onClick={handleToggleTheme}>
            {theme === 'light' ? (
              <>
                <MoonIcon size={13} />
                Sombre
              </>
            ) : (
              <>
                <SunIcon size={13} />
                Clair
              </>
            )}
          </button>
          <button type="button" className="topbar-btn topbar-btn-leave" onClick={handleLeave}>
            <LogOutIcon size={13} />
            Quitter
          </button>
        </div>
      </header>

      <div className="file-tabs">
        {files.map((f) => (
          <div
            key={f.name}
            className={`file-tab ${f.name === activeFile?.name ? 'active' : ''}`}
          >
            <button
              type="button"
              className="file-tab-name"
              onClick={() => setActiveFileName(f.name)}
            >
              <FileCodeIcon size={13} />
              {f.name}
            </button>
            {canEdit && files.length > 1 && (
              <button
                type="button"
                className="file-tab-close"
                aria-label={`Supprimer ${f.name}`}
                onClick={() => handleDeleteFile(f.name)}
              >
                <CloseIcon size={12} />
              </button>
            )}
          </div>
        ))}
        {canEdit &&
          (creatingFile ? (
            <form className="file-tab-form" onSubmit={handleCreateFile}>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="utils.js"
                maxLength={40}
                autoFocus
              />
              <button type="submit" className="topbar-btn" aria-label="Créer le fichier">
                <CheckIcon size={12} />
              </button>
              <button
                type="button"
                className="topbar-btn"
                aria-label="Annuler"
                onClick={() => setCreatingFile(false)}
              >
                <CloseIcon size={12} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="topbar-btn file-tab-add"
              onClick={() => setCreatingFile(true)}
            >
              <PlusIcon size={12} />
              Fichier
            </button>
          ))}
        {role === 'viewer' && <span className="readonly-pill">Lecture seule</span>}
      </div>

      <div className="room-body" ref={roomBodyRef}>
        <div className="editor-column">
          <main className="editor-area" ref={editorAreaRef} onMouseMove={handleMouseMove}>
            <CodeEditor
              language={activeLanguage}
              theme={theme === 'light' ? 'vs' : 'vs-dark'}
              readOnly={!canEdit}
              yText={yText}
              onCursorChange={handleCursorChange}
              remoteCursors={visibleCursors}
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
            {showHistory && (
              <HistoryPanel
                versions={versions}
                canEdit={canEdit}
                onSaveVersion={handleSaveVersion}
                onRestoreVersion={handleRestoreVersion}
                onClose={() => setShowHistory(false)}
              />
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
          {showConsole && (
            <ConsolePanel
              output={consoleOutput}
              running={consoleRunning}
              onClose={() => setShowConsole(false)}
              onClear={() => setConsoleOutput(null)}
            />
          )}
        </div>

        <div
          className={`sidebar-resizer ${isResizingSidebar ? 'active' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="Redimensionner la barre latérale"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerEnd}
          onPointerCancel={handleResizePointerEnd}
          onDoubleClick={() => setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
        />

        <aside className="sidebar" style={{ '--sidebar-width': `${sidebarWidth}px` }}>
          <ParticipantsList
            participants={participants}
            currentId={socketId}
            currentRole={role}
            typingUser={typingUser}
            onPermissionChange={handlePermissionChange}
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
