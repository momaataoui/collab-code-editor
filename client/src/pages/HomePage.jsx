import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { createRoom, getRoom } from '../api/rooms.js'
import { getUsername, saveUsername } from '../utils/username.js'

// Page d'accueil : saisir un pseudo, puis créer une salle ou en rejoindre une.
function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()

  // Si on arrive ici depuis un lien de salle sans pseudo, la RoomPage
  // nous renvoie avec l'identifiant de la salle pour pré-remplir le champ.
  const [username, setUsername] = useState(getUsername())
  const [roomId, setRoomId] = useState(location.state?.roomId ?? '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Vérifie le pseudo et le mémorise. Renvoie false s'il est vide.
  function checkUsername() {
    const name = username.trim()
    if (!name) {
      setError('Veuillez saisir un pseudonyme')
      return false
    }
    saveUsername(name)
    return true
  }

  async function handleCreate() {
    setError('')
    if (!checkUsername()) return

    setLoading(true)
    try {
      const room = await createRoom()
      navigate(`/room/${room.roomId}`)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  async function handleJoin(event) {
    event.preventDefault() // empêche le rechargement de la page à l'envoi du formulaire
    setError('')
    if (!checkUsername()) return

    const id = roomId.trim().toUpperCase()
    if (!id) {
      setError("Veuillez saisir l'identifiant de la salle")
      return
    }

    setLoading(true)
    try {
      await getRoom(id) // vérifie que la salle existe avant d'y entrer
      navigate(`/room/${id}`)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <div className="home-page">
      <div className="home-card">
        <h1>Collab Code Editor</h1>
        <p className="home-subtitle">Éditeur de code collaboratif en temps réel</p>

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

        <button type="button" className="btn btn-primary" onClick={handleCreate} disabled={loading}>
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

        {error && <p className="error-message">{error}</p>}
      </div>
    </div>
  )
}

export default HomePage
