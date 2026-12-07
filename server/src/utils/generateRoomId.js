import { randomInt } from 'crypto';

// Caractères utilisés pour l'identifiant.
// On retire 0/O et 1/I, qui se confondent quand on dicte l'identifiant à voix haute.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

// Génère un identifiant de salle aléatoire, par exemple "K7M2QX".
export function generateRoomId() {
  let id = '';
  for (let i = 0; i < LENGTH; i++) {
    id += ALPHABET[randomInt(ALPHABET.length)];
  }
  return id;
}
