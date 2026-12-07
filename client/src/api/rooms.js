// Fonctions qui appellent l'API REST du backend pour les salles.
// Grâce au proxy de Vite (vite.config.js), "/api/..." est transmis au backend (port 5000).

// Crée une salle. Renvoie { roomId: "K7M2QX" }.
export async function createRoom() {
  const res = await fetch('/api/rooms', { method: 'POST' })
  if (!res.ok) {
    throw new Error('Impossible de créer la salle')
  }
  return res.json()
}

// Récupère une salle par son identifiant. Renvoie { roomId, code, language, ... }.
// Lance l'erreur "Salle introuvable" si elle n'existe pas (code 404).
export async function getRoom(roomId) {
  const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`)
  if (res.status === 404) {
    throw new Error('Salle introuvable')
  }
  if (!res.ok) {
    throw new Error('Impossible de charger la salle')
  }
  return res.json()
}
