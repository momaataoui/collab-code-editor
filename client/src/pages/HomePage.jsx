import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { loginUser, registerUser } from '../api/auth.js'
import { createRoom, deleteRoom, getRoom, listMyRooms } from '../api/rooms.js'
import { clearAuth, getAuthUser, saveAuth } from '../utils/auth.js'
import { getUsername, saveUsername } from '../utils/username.js'
import {
  BrandIcon,
  LogOutIcon,
  MoonIcon,
  PlusIcon,
  SunIcon,
  TrashIcon,
} from '../components/Icons.jsx'

/**
 * Landing page and authenticated room dashboard.
 * Supports guest mode, email/password login & registration, creating/joining rooms,
 * and switching between dark and light themes.
 */
function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()

  const [theme, setTheme] = useState(() =>
    localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
  )

  const [authUser, setAuthUser] = useState(() => getAuthUser())
  const [authMode, setAuthMode] = useState('guest') // 'guest' | 'login' | 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [username, setUsername] = useState(() => getAuthUser()?.username || getUsername())
  const [roomName, setRoomName] = useState('')
  const [roomId, setRoomId] = useState(location.state?.roomId ?? '')

  const [myRooms, setMyRooms] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    if (!authUser) return
    listMyRooms()
      .then(setMyRooms)
      .catch(() => setMyRooms([]))
  }, [authUser])

  function checkUsername() {
    const name = (authUser?.username || username).trim()
    if (!name) {
      setError('Veuillez saisir un pseudonyme')
      return false
    }
    saveUsername(name)
    return true
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data =
        authMode === 'register'
          ? await registerUser({ username: username.trim(), email, password })
          : await loginUser({ email, password })
      saveAuth(data.token, data.user)
      saveUsername(data.user.username)
      setAuthUser(data.user)
      setUsername(data.user.username)
      setAuthMode('guest')
      setPassword('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    clearAuth()
    setAuthUser(null)
    setMyRooms([])
  }

  async function handleCreate() {
    setError('')
    if (!checkUsername()) return

    setLoading(true)
    try {
      const room = await createRoom({
        name: roomName.trim() || 'Salle sans titre',
      })
      navigate(`/room/${room.roomId}`)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  async function handleJoin(event) {
    event.preventDefault()
    setError('')
    if (!checkUsername()) return

    const id = roomId.trim().toUpperCase()
    if (!id) {
      setError("Veuillez saisir l'identifiant de la salle")
      return
    }

    setLoading(true)
    try {
      await getRoom(id)
      navigate(`/room/${id}`)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  async function handleDeleteSavedRoom(id) {
    try {
      await deleteRoom(id)
      setMyRooms((prev) => prev.filter((r) => r.roomId !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="home-shell">
      <header className="home-nav">
        <div className="brand-lockup">
          <span className="brand-mark">
            <BrandIcon size={16} />
          </span>
          <span>Collab Code Editor</span>
        </div>

        <div className="home-nav-actions">
          {authUser && (
            <div className="user-pill">
              <span>
                Connecté : <strong>{authUser.username}</strong>
              </span>
              <button
                type="button"
                className="topbar-btn topbar-btn-leave"
                onClick={handleLogout}
              >
                <LogOutIcon size={13} />
                Déconnexion
              </button>
            </div>
          )}
          <button
            type="button"
            className="topbar-btn topbar-btn-theme"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          >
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
        </div>
      </header>

      <main className="home-main">
        <div className="home-hero">
          <h1>Codez ensemble, en temps réel</h1>
          <p className="home-subtitle">
            Créez un espace de travail collaboratif instantané avec édition multi-curseurs,
            console partagée et historique des versions.
          </p>
        </div>

        <div className="home-layout">
          <div className="home-card">
            {!authUser && (
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'guest'}
                  className={`auth-tab ${authMode === 'guest' ? 'active-tab' : ''}`}
                  onClick={() => setAuthMode('guest')}
                >
                  Invité
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  className={`auth-tab ${authMode === 'login' ? 'active-tab' : ''}`}
                  onClick={() => setAuthMode('login')}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  className={`auth-tab ${authMode === 'register' ? 'active-tab' : ''}`}
                  onClick={() => setAuthMode('register')}
                >
                  Inscription
                </button>
              </div>
            )}

            {!authUser && authMode !== 'guest' ? (
              <form onSubmit={handleAuthSubmit} className="join-form">
                {authMode === 'register' && (
                  <label className="field">
                    Pseudonyme
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ex. : Mohamed"
                      maxLength={20}
                      required
                    />
                  </label>
                )}
                <label className="field">
                  E-mail
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    required
                  />
                </label>
                <label className="field">
                  Mot de passe
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 caractères minimum"
                    minLength={6}
                    required
                  />
                </label>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {authMode === 'register' ? 'Créer un compte' : 'Se connecter'}
                </button>
              </form>
            ) : (
              <>
                {!authUser && (
                  <label className="field">
                    Pseudonyme
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ex. : Mohamed"
                      maxLength={20}
                    />
                  </label>
                )}

                <label className="field">
                  Nom de la salle (optionnel)
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="ex. : TP Algorithmes"
                    maxLength={60}
                  />
                </label>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreate}
                  disabled={loading}
                >
                  <PlusIcon size={15} />
                  Create Room
                </button>

                <div className="divider">ou</div>

                <form onSubmit={handleJoin} className="join-form">
                  <label className="field">
                    Identifiant de la salle
                    <input
                      type="text"
                      value={roomId}
                      onChange={(e) => setRoomId(e.target.value)}
                      placeholder="ex. : K7M2QX"
                      maxLength={6}
                      className="room-id-input"
                    />
                  </label>
                  <button type="submit" className="btn" disabled={loading}>
                    Join Room
                  </button>
                </form>
              </>
            )}

            {error && <p className="error-message">{error}</p>}
          </div>

          {authUser && (
            <div className="home-card dashboard-card">
              <div className="dashboard-header">
                <h2>Mes salles sauvegardées</h2>
                <span className="count-pill">{myRooms.length}</span>
              </div>
              {myRooms.length === 0 ? (
                <p className="chat-empty">Aucune salle sauvegardée pour l'instant.</p>
              ) : (
                <ul className="dashboard-list">
                  {myRooms.map((r) => (
                    <li key={r.roomId} className="dashboard-item">
                      <div className="dashboard-info">
                        <strong>{r.name || r.roomId}</strong>
                        <span className="dashboard-meta">
                          <code>{r.roomId}</code>
                          <span>•</span>
                          <span>{r.language}</span>
                        </span>
                      </div>
                      <div className="dashboard-actions">
                        <button
                          type="button"
                          className="topbar-btn"
                          onClick={() => navigate(`/room/${r.roomId}`)}
                        >
                          Ouvrir
                        </button>
                        {r.isOwner && (
                          <button
                            type="button"
                            className="topbar-btn topbar-btn-icon topbar-btn-leave"
                            aria-label={`Supprimer ${r.name || r.roomId}`}
                            onClick={() => handleDeleteSavedRoom(r.roomId)}
                          >
                            <TrashIcon size={13} />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default HomePage
