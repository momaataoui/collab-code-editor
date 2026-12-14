import * as Y from 'yjs';
import { LANGUAGES, ROLES } from '../models/Room.js';
import { verifyToken } from '../middleware/auth.js';
import { executeCode } from '../utils/codeRunner.js';
import {
  addParticipant,
  applyYjsUpdate,
  createRoomFile,
  deleteRoomFile,
  getOrLoadRoom,
  getParticipantRole,
  getParticipants,
  getRoom,
  removeParticipant,
  restoreVersionSnapshot,
  saveVersionSnapshot,
  scheduleSave,
  updateFileLanguage,
} from './roomStore.js';

const MAX_CODE_LENGTH = 100_000;
const MAX_UPDATE_BYTES = 200_000;
const MAX_CHAT_LENGTH = 500;
const ROOM_ID_REGEX = /^[A-Z0-9]{6}$/;
const FILE_NAME_REGEX = /^[a-zA-Z0-9._-]{1,40}$/;

/**
 * Registers all Socket.IO real-time event handlers for collaborative editing:
 * room join/leave, Yjs CRDT updates, cursor/mouse presence, file management,
 * version snapshots, role permissions, chat, and shared code execution.
 */
export function registerSocketHandlers(io) {
  function saveLater(roomId) {
    scheduleSave(roomId, (status) => {
      io.to(roomId).emit('save-status', { status });
    });
  }

  function canEdit(socket, room) {
    const role = getParticipantRole(room, socket.data.userId, socket.id);
    return role === 'host' || role === 'editor';
  }

  function serializeVersions(versions) {
    return (versions || []).map((v) => ({
      _id: v._id,
      label: v.label,
      savedBy: v.savedBy,
      createdAt: v.createdAt,
    }));
  }

  io.on('connection', (socket) => {
    socket.on('join-room', async (data) => {
      const roomId = String(data?.roomId ?? '').trim().toUpperCase();
      const username = String(data?.username ?? '').trim().slice(0, 20);
      const userPayload = verifyToken(data?.token);

      if (!ROOM_ID_REGEX.test(roomId) || !username) {
        socket.emit('room-error', {
          message: 'Identifiant de salle invalide ou pseudonyme manquant',
        });
        return;
      }

      leaveCurrentRoom(io, socket);

      let room;
      try {
        room = await getOrLoadRoom(roomId);
      } catch (error) {
        console.error('Erreur MongoDB pendant join-room :', error.message);
        socket.emit('room-error', { message: 'Impossible de charger la salle' });
        return;
      }

      if (!socket.connected) return;

      if (!room) {
        socket.emit('room-error', { message: 'Salle introuvable' });
        return;
      }

      const userId = userPayload?.sub || null;
      const effectiveName = userPayload?.username || username;

      socket.data.roomId = roomId;
      socket.data.username = effectiveName;
      socket.data.userId = userId;

      socket.join(roomId);
      addParticipant(roomId, socket.id, effectiveName, userId);

      const role = getParticipantRole(room, userId, socket.id);

      socket.emit('room-state', {
        name: room.name,
        role,
        code: room.code,
        language: room.language,
        files: room.files.map(({ name, language }) => ({ name, language })),
        versions: serializeVersions(room.versions),
        yjsState: Array.from(Y.encodeStateAsUpdate(room.ydoc)),
      });

      io.to(roomId).emit('participants-update', getParticipants(roomId));
      socket.to(roomId).emit('room-notification', {
        message: `${effectiveName} a rejoint la salle`,
      });

      console.log(`${effectiveName} a rejoint la salle ${roomId} (${role})`);
    });

    socket.on('yjs-update', (data) => {
      const room = getJoinedRoom(socket, data);
      const rawUpdate = data?.update;
      if (!room || !rawUpdate || !canEdit(socket, room)) return;

      const isValidBytes =
        Array.isArray(rawUpdate) ||
        rawUpdate instanceof Uint8Array ||
        Buffer.isBuffer(rawUpdate);
      if (!isValidBytes || rawUpdate.length > MAX_UPDATE_BYTES) return;

      try {
        applyYjsUpdate(socket.data.roomId, rawUpdate);
      } catch (error) {
        console.error('Mise à jour Yjs invalide :', error.message);
        return;
      }

      socket.to(socket.data.roomId).emit('yjs-update', {
        update: rawUpdate,
        username: socket.data.username,
      });
      saveLater(socket.data.roomId);
    });

    socket.on('language-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !canEdit(socket, room) || !LANGUAGES.includes(data.language)) return;

      const fileName = typeof data.fileName === 'string' ? data.fileName : room.files[0]?.name;
      updateFileLanguage(socket.data.roomId, fileName, data.language);
      io.to(socket.data.roomId).emit('files-update', {
        files: room.files.map(({ name, language }) => ({ name, language })),
      });
      socket.to(socket.data.roomId).emit('language-change', { language: data.language });
      saveLater(socket.data.roomId);
    });

    socket.on('file-create', (data) => {
      const room = getJoinedRoom(socket, data);
      const name = String(data?.name ?? '').trim();
      const language = LANGUAGES.includes(data?.language) ? data.language : 'javascript';
      if (!room || !canEdit(socket, room) || !FILE_NAME_REGEX.test(name)) return;

      const created = createRoomFile(socket.data.roomId, name, language);
      if (!created) return;

      io.to(socket.data.roomId).emit('files-update', {
        files: room.files.map(({ name: n, language: l }) => ({ name: n, language: l })),
      });
      saveLater(socket.data.roomId);
    });

    socket.on('file-delete', (data) => {
      const room = getJoinedRoom(socket, data);
      const name = String(data?.name ?? '').trim();
      if (!room || !canEdit(socket, room) || !name) return;

      if (!deleteRoomFile(socket.data.roomId, name)) return;

      io.to(socket.data.roomId).emit('files-update', {
        files: room.files.map(({ name: n, language: l }) => ({ name: n, language: l })),
      });
      saveLater(socket.data.roomId);
    });

    socket.on('version-save', async (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !canEdit(socket, room)) return;

      const versions = await saveVersionSnapshot(
        socket.data.roomId,
        data?.label,
        socket.data.username
      );
      if (!versions) return;

      io.to(socket.data.roomId).emit('versions-update', {
        versions: serializeVersions(versions),
      });
    });

    socket.on('version-restore', async (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !canEdit(socket, room) || !data?.versionId) return;

      const restored = await restoreVersionSnapshot(socket.data.roomId, data.versionId);
      if (!restored) return;

      io.to(socket.data.roomId).emit('room-sync', {
        files: restored.files.map(({ name, language }) => ({ name, language })),
        yjsState: Array.from(Y.encodeStateAsUpdate(restored.ydoc)),
      });
      io.to(socket.data.roomId).emit('room-notification', {
        message: `${socket.data.username} a restauré une version`,
      });
    });

    socket.on('run-code', async (data) => {
      const room = getJoinedRoom(socket, data);
      const language = data?.language;
      const code = data?.code;
      if (
        !room ||
        !canEdit(socket, room) ||
        !LANGUAGES.includes(language) ||
        typeof code !== 'string' ||
        code.length > MAX_CODE_LENGTH
      ) {
        return;
      }

      const roomId = socket.data.roomId;
      io.to(roomId).emit('console-running', {
        username: socket.data.username,
        language,
      });

      const result = await executeCode(language, code);
      io.to(roomId).emit('console-output', {
        username: socket.data.username,
        language,
        ...result,
      });
    });

    socket.on('permission-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room) return;
      const callerRole = getParticipantRole(room, socket.data.userId, socket.id);
      if (callerRole !== 'host') return;

      const targetId = String(data?.targetSocketId ?? '');
      const nextRole = data?.role;
      if (!targetId || targetId === socket.id || !ROLES.includes(nextRole)) return;

      const target = room.participants.get(targetId);
      if (!target) return;

      room.sessionRoles.set(targetId, nextRole);
      if (target.userId) {
        room.permissions.set(target.userId, nextRole);
        saveLater(socket.data.roomId);
      }

      io.to(targetId).emit('role-update', { role: nextRole });
      io.to(socket.data.roomId).emit('participants-update', getParticipants(socket.data.roomId));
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
        fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
      });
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

    socket.on('code-change', (data) => {
      const room = getJoinedRoom(socket, data);
      if (!room || !canEdit(socket, room) || typeof data.code !== 'string' || data.code.length > MAX_CODE_LENGTH) {
        return;
      }

      room.code = data.code;
      socket.to(socket.data.roomId).emit('code-change', {
        code: data.code,
        username: socket.data.username,
      });
      saveLater(socket.data.roomId);
    });

    socket.on('disconnect', () => {
      leaveCurrentRoom(io, socket);
    });
  });
}

function getJoinedRoom(socket, data) {
  const roomId = socket.data.roomId;
  if (!roomId || String(data?.roomId ?? '').toUpperCase() !== roomId) return null;
  return getRoom(roomId);
}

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
  console.log(`${username} a quitté la salle ${roomId}`);
}
