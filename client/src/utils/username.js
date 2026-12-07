// Mémorise le pseudonyme dans le navigateur (sessionStorage) pour qu'il
// ne soit pas perdu quand on recharge la page. Il est effacé à la fermeture de l'onglet.
//
// Les try/catch évitent un plantage si le navigateur bloque le stockage
// (par exemple en navigation privée avec certains réglages).
const KEY = 'username'

export function getUsername() {
  try {
    return sessionStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}

export function saveUsername(username) {
  try {
    sessionStorage.setItem(KEY, username)
  } catch {
    // stockage indisponible : le pseudo sera simplement redemandé
  }
}
