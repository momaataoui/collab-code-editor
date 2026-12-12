import * as Y from 'yjs';
import Room from '../models/Room.js';

// Mémoire du serveur : l'état "en direct" de chaque salle ouverte.
//
//   rooms = Map {
//     "K7M2QX" => {
//       code: "console.log('Hello');",
//       language: "javascript",
//       participants: Map { socketId => "Mohamed", socketId => "Ahmed" },
//       dirty: true,        // modifications pas encore sauvegardées dans MongoDB
//       saveTimer: ...,     // compte à rebours du debounce en cours
//       savePromise: ...,   // écriture MongoDB en cours
//     }
//   }
//
// Pourquoi en mémoire ? Le code change à chaque frappe : le garder ici permet de
// donner le code ACTUEL à un nouvel arrivant, et de ne sauvegarder dans MongoDB
// qu'après une courte pause (debounce) plutôt qu'à chaque frappe.
// Une salle est retirée de la mémoire quand son dernier participant la quitte.
const rooms = new Map();

// Délai sans modification avant de sauvegarder (debounce)
const SAVE_DELAY_MS = 1500;

// Dernières sauvegardes des salles qui viennent d'être retirées de la mémoire.
// Si quelqu'un rejoint la salle pendant cette écriture, on attend qu'elle se termine
// avant de relire MongoDB (sinon on relirait l'ancien code).
const finalSaves = new Map();

// Renvoie l'état d'une salle ouverte, ou la charge depuis MongoDB si personne n'y est encore.
// Renvoie null si la salle n'existe pas en base.
export async function getOrLoadRoom(roomId) {
  if (rooms.has(roomId)) return rooms.get(roomId);

  if (finalSaves.has(roomId)) {
    await finalSaves.get(roomId);
  }

  const doc = await Room.findOne({ roomId });
  if (!doc) return null;

  // Pendant la lecture en base, un autre participant a pu charger la même salle :
  // on garde alors la version déjà en mémoire.
  if (!rooms.has(roomId)) {
    const ydoc = new Y.Doc();
    if (doc.code) {
      ydoc.getText('monaco').insert(0, doc.code);
    }
    rooms.set(roomId, {
      code: doc.code,
      language: doc.language,
      ydoc,
      participants: new Map(),
      dirty: false,
      saveTimer: null,
      savePromise: null,
    });
  }
  return rooms.get(roomId);
}

// Applique une mise à jour CRDT Yjs à la salle et synchronise room.code pour MongoDB.
export function applyYjsUpdate(roomId, update) {
  const room = rooms.get(roomId);
  if (!room) return null;

  Y.applyUpdate(room.ydoc, new Uint8Array(update));
  room.code = room.ydoc.getText('monaco').toString();
  return room;
}

// Renvoie l'état d'une salle ouverte (ou undefined si elle n'est pas en mémoire).
export function getRoom(roomId) {
  return rooms.get(roomId);
}

export function addParticipant(roomId, socketId, username) {
  rooms.get(roomId)?.participants.set(socketId, username);
}

// Retire un participant. Si la salle est vide, elle est sauvegardée immédiatement
// (si besoin) puis retirée de la mémoire.
export function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.participants.delete(socketId);
  if (room.participants.size > 0) return;

  // Plus personne : on annule le debounce et on sauvegarde tout de suite
  clearTimeout(room.saveTimer);
  rooms.delete(roomId);
  room.ydoc?.destroy();

  const lastSave = room.dirty ? saveRoom(roomId, room) : room.savePromise;
  if (lastSave) {
    finalSaves.set(roomId, lastSave);
    lastSave.finally(() => {
      if (finalSaves.get(roomId) === lastSave) finalSaves.delete(roomId);
    });
  }
}

// Liste des participants d'une salle, au format envoyé aux clients :
// [{ id: "socketId", username: "Mohamed" }, ...]
// L'id permet de distinguer deux participants qui auraient le même pseudo.
export function getParticipants(roomId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return [...room.participants].map(([id, username]) => ({ id, username }));
}

// Programme une sauvegarde après SAVE_DELAY_MS sans nouvelle modification (debounce).
// onResult('saved' | 'error') est appelé quand la salle est à jour dans MongoDB,
// ou si l'écriture a échoué.
export function scheduleSave(roomId, onResult) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.dirty = true;

  // Chaque nouvelle modification annule le compte à rebours précédent...
  clearTimeout(room.saveTimer);

  // ...et en relance un nouveau. La sauvegarde n'a lieu qu'après une pause.
  room.saveTimer = setTimeout(async () => {
    room.saveTimer = null;
    const status = await saveRoom(roomId, room);

    // On n'annonce "sauvegardé" que si rien n'a changé pendant l'écriture
    if (status === 'error' || (!room.dirty && !room.saveTimer)) {
      onResult(status);
    }
  }, SAVE_DELAY_MS);
}

// Sauvegarde immédiatement toutes les salles ouvertes (utilisé à l'arrêt du serveur).
export async function saveAllRooms() {
  const saves = [...finalSaves.values()];
  for (const [roomId, room] of rooms) {
    clearTimeout(room.saveTimer);
    if (room.dirty) saves.push(saveRoom(roomId, room));
  }
  await Promise.all(saves);
}

// Écrit le code et le langage actuels de la salle dans MongoDB.
// Renvoie une promesse qui donne 'saved' ou 'error'.
function saveRoom(roomId, room) {
  room.dirty = false;
  const { code, language } = room;

  // updateOne met aussi à jour "updatedAt" automatiquement (option timestamps du modèle)
  room.savePromise = Room.updateOne({ roomId }, { code, language }).then(
    () => {
      console.log(`💾 Salle ${roomId} sauvegardée (${code.length} caractères)`);
      return 'saved';
    },
    (error) => {
      // Échec : on garde la salle "à sauvegarder" pour réessayer plus tard
      room.dirty = true;
      console.error(`❌ Sauvegarde de la salle ${roomId} impossible :`, error.message);
      return 'error';
    }
  );
  return room.savePromise;
}
