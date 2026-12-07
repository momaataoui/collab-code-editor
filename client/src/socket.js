import { io } from 'socket.io-client'

// Connexion Socket.IO unique, partagée par toute l'application.
//
// - Sans adresse, io() se connecte au même serveur que la page (localhost:5173),
//   et le proxy de Vite transmet la connexion au backend (localhost:5000).
// - autoConnect: false : la connexion n'est ouverte qu'en entrant dans une salle
//   (socket.connect() dans RoomPage), pas sur la page d'accueil.
// - En cas de coupure, Socket.IO tente de se reconnecter automatiquement.
export const socket = io({ autoConnect: false })
