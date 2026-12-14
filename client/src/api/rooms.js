import { authHeaders } from '../utils/auth.js'

/**
 * Creates a new collaborative room (attached to the signed-in user when authenticated).
 */
export async function createRoom(options = {}) {
  const response = await fetch('/api/rooms', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(options),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.message || 'Impossible de créer la salle')
  }
  return data
}

/**
 * Retrieves room metadata by its 6-character room ID.
 */
export async function getRoom(roomId) {
  const response = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
    headers: { ...authHeaders() },
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.message || 'Salle introuvable')
  }
  return data
}

/**
 * Lists rooms owned by or saved for the currently authenticated user.
 */
export async function listMyRooms() {
  const response = await fetch('/api/rooms', {
    headers: { ...authHeaders() },
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.message || 'Impossible de charger vos salles')
  }
  return data.rooms
}

/**
 * Permanently deletes a room owned by the authenticated user.
 */
export async function deleteRoom(roomId) {
  const response = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    headers: { ...authHeaders() },
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.message || 'Impossible de supprimer la salle')
  }
  return data
}
