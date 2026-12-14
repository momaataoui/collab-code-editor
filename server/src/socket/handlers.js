import * as Y from 'yjs';
import { LANGUAGES } from '../models/Room.js';
import {
  addParticipant,
  applyYjsUpdate,
  getOrLoadRoom,
  getParticipants,
  getRoom,
  removeParticipant,
  scheduleSave,
} from './roomStore.js';

const MAX_CODE_LENGTH = 100_000;
const MAX_UPDATE_BYTES = 200_000;
const MAX_CHAT_LENGTH = 500;
const ROOM_ID_REGEX = /^[A-Z0-9]{6}$/;

// Gestion des événements Socket.IO.
//
// Événements reçus du client :
//   join-room        { roomId, username }  -> entrer dans une salle
//   code-change      { roomId, code }      -> nouveau contenu de l'éditeur
//   language-change  { roomId, language }  -> nouveau langage
//   cursor-change    { roomId, position }  -> position du curseur { lineNumber, column }
//   disconnect                             -> automatique (onglet fermé, réseau coupé)
//
// Événements envoyés au client :
//   room-state           { code, language }        -> état actuel, envoyé au nouvel arrivant
//   code-change          { code, username }        -> modification d'un autre participant
//   language-change      { language }              -> langage changé par un autre participant
//   cursor-change        { id, username, position }-> curseur d'un autre participant
//   participants-update  [{ id, username }, ...]   -> liste des connectés
//   room-error           { message }               -> salle introuvable ou données invalides
//   save-status          { status }                -> 'saved' ou 'error', après l'écriture dans MongoDB
export function registerSocketHandlers(io) {
  // Sauvegarde la salle dans MongoDB après une courte pause (debounce),
  // puis prévient toute la salle du résultat.
  function saveLater(roomId) {
    scheduleSave(roomId, (status) => {
      io.to(roomId).emit('save-status', { status });
    });
  }

  // "connection" se déclenche à chaque nouveau navigateur connecté.
  // "socket" représente la connexion avec CE navigateur.
  io.on('connection', (socket) => {
    socket.on('join-room', async (data) => {
      const roomId = String(data?.roomId ?? '').trim().toUpperCase();
      const username = String(data?.username ?? '').trim().slice(0, 20);

      if (!ROOM_ID_REGEX.test(roomId) || !username) {
        socket.emit('room-error', { message: 'Identifiant de salle invalide ou pseudonyme manquant' });
        return;
      }

      // Si ce navigateur était déjà dans une salle (ex. : reconnexion), on l'en retire d'abord
      leaveCurrentRoom(io, socket);

      let room;
      try {
        room = await getOrLoadRoom(roomId);
      } catch (error) {
        console.error('❌ Erreur MongoDB pendant join-room :', error.message);
        socket.emit('room-error', { message: 'Impossible de charger la salle' });
        return;
      }

      // Le navigateur a pu se déconnecter pendant la lecture en base
      if (!socket.connected) return;

      if (!room) {
        socket.emit('room-error', { message: 'Salle introuvable' });
        return;
      }

      // On mémorise la salle et le pseudo directement sur la connexion
      socket.data.roomId = roomId;
      socket.data.username = username;

      // socket.join : ajoute cette connexion au groupe Socket.IO de la salle
      socket.join(roomId);
      addParticipant(roomId, socket.id, username);

      // Au nouvel arrivant seulement : le code, le langage et l'état Yjs actuels
      socket.emit('room-state', {
        code: room.code,
        language: room.language,
        yjsState: Array.from(Y.encodeStateAsUpdate(room.ydoc)),
      });

      // À toute la salle (nouvel arrivant compris) : la liste des participants
      io.to(roomId).emit('participants-update', getParticipants(roomId));
      socket.to(roomId).emit('room-notification', {
        message: `${username} a rejoint la salle`,
      });

      console.log(`👋 ${username} a rejoint la salle ${roomId}`);
    });

    socket.on('yjs-update', (data) => {
      const room = getJoinedRoom(socket, data);
      const rawUpdate = data?.update;
      if (!room || !rawUpdate) return;

      const isValidBytes =
        Array.isArray(rawUpdate) ||
        rawUpdate instanceof Uint8Array ||
        Buffer.isBuffer(rawUpdate);
      if (!isValidBytes || rawUpdate.length > MAX_UPDATE_BYTES) return;

      try {
        applyYjsUpdate(socket.data.roomId, rawUpdate);
      } catch (error) {
        console.error('❌ Mise à jour Yjs invalide :', error.message);
        return;
      }

      socket.to(socket.data.roomId).emit('yjs-update', {
        update: rawUpdate,
        username: socket.data.username,
      });
      saveLater(socket.data.roomId);
    });

    socket.on('mouse-move', (data) => {
      const room = getJoinedRoom(socket, data);
      const x = data?.x;
      const y = data?.y;
      if (
        !room ||
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        x < 0 ||
        x > 1 ||
        y < 0 ||
        y > 1
      ) {
        return;
      }

      socket.to(socket.data.roomId).emit('mouse-move', {
        id: socket.id,
        username: socket.data.username,
        x,
        y,
      });
    });

    socket.on('code-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || typeof data.code !== 'string' || data.code.length > MAX_CODE_LENGTH) return;

      room.code = data.code;

      // socket.to(...) : envoie à tous les membres de la salle SAUF l'expéditeur
      // (il a déjà ce code dans son éditeur).
      socket.to(socket.data.roomId).emit('code-change', {
        code: data.code,
        username: socket.data.username,
      });
      saveLater(socket.data.roomId);
    });

    socket.on('cursor-change', (data) => {
      const room = getJoinedRoom(socket, data);
      const pos = data?.position;
      if (
        !room ||
        !pos ||
        !Number.isInteger(pos.lineNumber) ||
        !Number.isInteger(pos.column) ||
        pos.lineNumber < 1 ||
        pos.column < 1
      ) {
        return;
      }

      socket.to(socket.data.roomId).emit('cursor-change', {
        id: socket.id,
        username: socket.data.username,
        position: { lineNumber: pos.lineNumber, column: pos.column },
      });
    });

    socket.on('language-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !LANGUAGES.includes(data.language)) return;

      room.language = data.language;
      socket.to(socket.data.roomId).emit('language-change', { language: data.language });
      saveLater(socket.data.roomId);
    });

    socket.on('chat-message', (data) => {
      const room = getJoinedRoom(socket, data);
      const text = typeof data?.text === 'string' ? data.text.trim().slice(0, MAX_CHAT_LENGTH) : '';
      if (!room || !text) return;

      io.to(socket.data.roomId).emit('chat-message', {
        id: `${socket.id}-${Date.now()}`,
        senderId: socket.id,
        username: socket.data.username,
        text,
        timestamp: Date.now(),
      });
    });

    socket.on('disconnect', () => {
      leaveCurrentRoom(io, socket);
    });
  });
}

// Renvoie l'état de la salle si ce navigateur a bien rejoint la salle indiquée.
// Empêche un client d'envoyer des modifications à une salle qu'il n'a pas rejointe.
function getJoinedRoom(socket, data) {
  const roomId = socket.data.roomId;
  if (!roomId || String(data?.roomId ?? '').toUpperCase() !== roomId) return null;
  return getRoom(roomId);
}

// Retire ce navigateur de sa salle actuelle et prévient les participants restants.
function leaveCurrentRoom(io, socket) {
  const { roomId, username } = socket.data;
  if (!roomId) return;

  socket.leave(roomId);
  removeParticipant(roomId, socket.id);
  socket.data.roomId = undefined;

  io.to(roomId).emit('participants-update', getParticipants(roomId));
  if (username) {
    socket.to(roomId).emit('room-notification', {
      message: `${username} a quitté la salle`,
    });
  }
  console.log(`🚪 ${username} a quitté la salle ${roomId}`);
}
