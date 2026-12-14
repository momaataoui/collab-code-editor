import { authHeaders } from '../utils/auth.js'

/**
 * Registers a new user account and returns `{ token, user }`.
 */
export async function registerUser({ username, email, password }) {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || "Erreur lors de l'inscription")
  return data
}

/**
 * Authenticates an existing user and returns `{ token, user }`.
 */
export async function loginUser({ email, password }) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Identifiants invalides')
  return data
}

/**
 * Fetches the currently authenticated user profile, or returns `null` if unauthenticated.
 */
export async function fetchCurrentUser() {
  const response = await fetch('/api/auth/me', {
    headers: { ...authHeaders() },
  })
  if (!response.ok) return null
  const data = await response.json()
  return data.user
}
