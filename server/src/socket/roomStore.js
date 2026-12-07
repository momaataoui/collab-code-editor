import Room from '../models/Room.js';

// Mémoire du serveur : l'état "en direct" de chaque salle ouverte.
//
//   rooms = Map {
//     "K7M2QX" => {
//       code: "console.log('Hello');",
//       language: "javascript",
//       participants: Map { socketId => "Mohamed", socketId => "Ahmed" }
//     }
//   }
//
// Pourquoi en mémoire ? Le code change à chaque frappe : le garder ici permet de
// donner le code ACTUEL à un nouvel arrivant sans interroger MongoDB à chaque fois.
// Une salle est retirée de la mémoire quand son dernier participant la quitte.
const rooms = new Map();

// Renvoie l'état d'une salle ouverte, ou la charge depuis MongoDB si personne n'y est encore.
// Renvoie null si la salle n'existe pas en base.
export async function getOrLoadRoom(roomId) {
  if (rooms.has(roomId)) return rooms.get(roomId);

  const doc = await Room.findOne({ roomId });
  if (!doc) return null;

  // Pendant la lecture en base, un autre participant a pu charger la même salle :
  // on garde alors la version déjà en mémoire.
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      code: doc.code,
      language: doc.language,
      participants: new Map(),
    });
  }
  return rooms.get(roomId);
}

// Renvoie l'état d'une salle ouverte (ou undefined si elle n'est pas en mémoire).
export function getRoom(roomId) {
  return rooms.get(roomId);
}

export function addParticipant(roomId, socketId, username) {
  rooms.get(roomId)?.participants.set(socketId, username);
}

// Retire un participant. Si la salle est vide, elle est retirée de la mémoire.
export function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.participants.delete(socketId);
  if (room.participants.size === 0) {
    rooms.delete(roomId);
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
