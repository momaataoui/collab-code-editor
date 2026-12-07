import { LANGUAGES } from '../models/Room.js';
import {
  addParticipant,
  getOrLoadRoom,
  getParticipants,
  getRoom,
  removeParticipant,
  scheduleSave,
} from './roomStore.js';

// Gestion des événements Socket.IO.
//
// Événements reçus du client :
//   join-room        { roomId, username }  -> entrer dans une salle
//   code-change      { roomId, code }      -> nouveau contenu de l'éditeur
//   language-change  { roomId, language }  -> nouveau langage
//   disconnect                             -> automatique (onglet fermé, réseau coupé)
//
// Événements envoyés au client :
//   room-state           { code, language }        -> état actuel, envoyé au nouvel arrivant
//   code-change          { code }                  -> modification d'un autre participant
//   language-change      { language }              -> langage changé par un autre participant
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

      if (!roomId || !username) {
        socket.emit('room-error', { message: 'Salle ou pseudonyme manquant' });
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

      // Au nouvel arrivant seulement : le code et le langage actuels de la salle
      socket.emit('room-state', { code: room.code, language: room.language });

      // À toute la salle (nouvel arrivant compris) : la liste des participants
      io.to(roomId).emit('participants-update', getParticipants(roomId));

      console.log(`👋 ${username} a rejoint la salle ${roomId}`);
    });

    socket.on('code-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || typeof data.code !== 'string') return;

      room.code = data.code;

      // socket.to(...) : envoie à tous les membres de la salle SAUF l'expéditeur
      // (il a déjà ce code dans son éditeur).
      socket.to(socket.data.roomId).emit('code-change', { code: data.code });
      saveLater(socket.data.roomId);
    });

    socket.on('language-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !LANGUAGES.includes(data.language)) return;

      room.language = data.language;
      socket.to(socket.data.roomId).emit('language-change', { language: data.language });
      saveLater(socket.data.roomId);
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
  console.log(`🚪 ${username} a quitté la salle ${roomId}`);
}
