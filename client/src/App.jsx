import { Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import RoomPage from './pages/RoomPage.jsx'

// Routage : associe chaque adresse (URL) à une page.
// - "/"              -> page d'accueil (Create Room / Join Room)
// - "/room/K7M2QX"   -> salle de collaboration
// - toute autre adresse -> retour à l'accueil
function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/room/:roomId" element={<RoomPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
