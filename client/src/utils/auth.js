// Client-side JWT & user profile persistence in localStorage.
const TOKEN_KEY = 'collab_jwt_token'
const USER_KEY = 'collab_auth_user'

/** Returns the stored JWT token, or an empty string if none is saved. */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

/** Parses and returns the cached authenticated user object, or `null`. */
export function getAuthUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Persists the JWT token and user summary after login or registration. */
export function saveAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

/** Clears stored authentication credentials on logout. */
export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

/** Builds the Authorization Bearer header object when a token is present. */
export function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}
