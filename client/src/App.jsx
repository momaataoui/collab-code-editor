import { useEffect, useState } from 'react'

// Étape 1 : page de test qui vérifie que le frontend communique avec le backend.
// Elle sera remplacée par la page d'accueil (Create Room / Join Room) à l'étape 3.
function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then(setHealth)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <main className="container">
      <h1>Collab Code Editor</h1>

      {!health && !error && <p>Vérification du backend…</p>}

      {error && (
        <p className="status error">❌ Backend injoignable ({error})</p>
      )}

      {health && (
        <ul className="status-list">
          <li>✅ Backend : {health.status}</li>
          <li>
            {health.database === 'connected' ? '✅' : '❌'} MongoDB :{' '}
            {health.database}
          </li>
        </ul>
      )}
    </main>
  )
}

export default App
