import * as Y from 'yjs';
import Room from '../models/Room.js';

/**
 * In-memory store for active collaborative rooms, Yjs documents (`Y.Doc`),
 * connected participants, role permissions, and debounced MongoDB persistence.
 */
const rooms = new Map();
const SAVE_DELAY_MS = 1500;
const finalSaves = new Map();

/**
 * Normalizes a persisted Room document's `files` array (falling back to
 * legacy single-file `code`/`language` fields when `files` is empty).
 */
function buildInitialFiles(doc) {
  if (Array.isArray(doc.files) && doc.files.length > 0) {
    return doc.files.map((f) => ({
      name: f.name,
      language: f.language || doc.language || 'javascript',
      content: f.content ?? '',
    }));
  }
  const ext = doc.language === 'python' ? 'py' : doc.language === 'java' ? 'java' : 'js';
  return [
    {
      name: `main.${ext}`,
      language: doc.language || 'javascript',
      content: doc.code ?? '',
    },
  ];
}

/**
 * Mirrors current Yjs `Y.Text` contents back into `room.files` and `room.code`
 * prior to saving snapshots or persisting to MongoDB.
 */
function syncRoomSnapshot(room) {
  for (const file of room.files) {
    file.content = room.ydoc.getText(`file:${file.name}`).toString();
  }
  const primary = room.files[0];
  if (primary) {
    room.code = primary.content;
    room.language = primary.language;
  }
}

// Renvoie l'état d'une salle ouverte, ou la charge depuis MongoDB.
export async function getOrLoadRoom(roomId) {
  if (rooms.has(roomId)) return rooms.get(roomId);

  if (finalSaves.has(roomId)) {
    await finalSaves.get(roomId);
  }

  const doc = await Room.findOne({ roomId });
  if (!doc) return null;

  if (!rooms.has(roomId)) {
    const files = buildInitialFiles(doc);
    const ydoc = new Y.Doc();
    for (const file of files) {
      if (file.content) {
        ydoc.getText(`file:${file.name}`).insert(0, file.content);
      }
    }

    const permissions = new Map();
    if (doc.permissions instanceof Map) {
      for (const [k, v] of doc.permissions) permissions.set(k, v);
    } else if (doc.permissions && typeof doc.permissions === 'object') {
      for (const [k, v] of Object.entries(doc.permissions)) permissions.set(k, v);
    }

    rooms.set(roomId, {
      name: doc.name || 'Salle sans titre',
      ownerId: doc.ownerId ? doc.ownerId.toString() : null,
      defaultRole: doc.defaultRole || 'editor',
      permissions,
      sessionRoles: new Map(),
      code: files[0]?.content ?? '',
      language: files[0]?.language ?? 'javascript',
      files,
      versions: Array.isArray(doc.versions) ? doc.versions : [],
      ydoc,
      participants: new Map(), // socketId -> { username, userId }
      dirty: false,
      saveTimer: null,
      savePromise: null,
    });
  }
  return rooms.get(roomId);
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}

export function getParticipantRole(room, userId, socketId) {
  if (!room) return 'viewer';
  if (room.ownerId && userId && room.ownerId === userId) return 'host';
  if (room.sessionRoles.has(socketId)) return room.sessionRoles.get(socketId);
  if (userId && room.permissions.has(userId)) return room.permissions.get(userId);
  return room.defaultRole || 'editor';
}

export function addParticipant(roomId, socketId, username, userId = null) {
  const room = rooms.get(roomId);
  if (!room) return;
  room.participants.set(socketId, { username, userId });
}

export function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.participants.delete(socketId);
  room.sessionRoles.delete(socketId);
  if (room.participants.size > 0) return;

  clearTimeout(room.saveTimer);
  rooms.delete(roomId);

  const lastSave = room.dirty ? saveRoom(roomId, room) : room.savePromise;
  if (lastSave) {
    finalSaves.set(roomId, lastSave);
    lastSave.finally(() => {
      room.ydoc?.destroy();
      if (finalSaves.get(roomId) === lastSave) finalSaves.delete(roomId);
    });
  } else {
    room.ydoc?.destroy();
  }
}

export function getParticipants(roomId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return [...room.participants].map(([id, info]) => {
    const username = typeof info === 'string' ? info : info.username;
    const userId = typeof info === 'string' ? null : info.userId;
    return {
      id,
      username,
      role: getParticipantRole(room, userId, id),
    };
  });
}

export function applyYjsUpdate(roomId, update) {
  const room = rooms.get(roomId);
  if (!room) return null;

  Y.applyUpdate(room.ydoc, new Uint8Array(update));
  syncRoomSnapshot(room);
  return room;
}

export function createRoomFile(roomId, name, language) {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.files.some((f) => f.name === name)) return null;

  const file = { name, language, content: '' };
  room.files.push(file);
  room.dirty = true;
  return file;
}

export function deleteRoomFile(roomId, name) {
  const room = rooms.get(roomId);
  if (!room || room.files.length <= 1) return false;

  const idx = room.files.findIndex((f) => f.name === name);
  if (idx === -1) return false;

  room.files.splice(idx, 1);
  const yText = room.ydoc.getText(`file:${name}`);
  if (yText.length > 0) {
    room.ydoc.transact(() => {
      yText.delete(0, yText.length);
    });
  }
  syncRoomSnapshot(room);
  room.dirty = true;
  return true;
}

export function updateFileLanguage(roomId, fileName, language) {
  const room = rooms.get(roomId);
  if (!room) return false;
  const file = room.files.find((f) => f.name === fileName) || room.files[0];
  if (!file) return false;
  file.language = language;
  syncRoomSnapshot(room);
  room.dirty = true;
  return true;
}

export async function saveVersionSnapshot(roomId, label, savedBy) {
  const room = rooms.get(roomId);
  if (!room) return null;

  syncRoomSnapshot(room);
  const snapshot = {
    label: String(label || 'Instantané').trim().slice(0, 80) || 'Instantané',
    savedBy: String(savedBy || 'Participant').trim().slice(0, 20),
    files: room.files.map((f) => ({ name: f.name, language: f.language, content: f.content })),
    createdAt: new Date(),
  };

  const updated = await Room.findOneAndUpdate(
    { roomId },
    {
      $push: {
        versions: {
          $each: [snapshot],
          $slice: -20,
        },
      },
    },
    { new: true }
  );

  if (updated) {
    room.versions = updated.versions;
  }
  return room.versions;
}

export async function restoreVersionSnapshot(roomId, versionId) {
  const room = rooms.get(roomId);
  if (!room) return null;

  const doc = await Room.findOne({ roomId });
  const version = doc?.versions?.id(versionId);
  if (!version || !version.files?.length) return null;

  room.ydoc.transact(() => {
    for (const oldFile of room.files) {
      const yText = room.ydoc.getText(`file:${oldFile.name}`);
      if (yText.length > 0) yText.delete(0, yText.length);
    }
    for (const vFile of version.files) {
      const yText = room.ydoc.getText(`file:${vFile.name}`);
      if (vFile.content) yText.insert(0, vFile.content);
    }
  });

  room.files = version.files.map((f) => ({
    name: f.name,
    language: f.language,
    content: f.content,
  }));
  syncRoomSnapshot(room);
  await saveRoom(roomId, room);
  return room;
}

export function scheduleSave(roomId, onResult) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.dirty = true;
  clearTimeout(room.saveTimer);

  room.saveTimer = setTimeout(async () => {
    room.saveTimer = null;
    const status = await saveRoom(roomId, room);

    if (status === 'error' || (!room.dirty && !room.saveTimer)) {
      onResult(status);
    }
  }, SAVE_DELAY_MS);
}

export async function saveAllRooms() {
  const saves = [...finalSaves.values()];
  for (const [roomId, room] of rooms) {
    clearTimeout(room.saveTimer);
    if (room.dirty) saves.push(saveRoom(roomId, room));
  }
  await Promise.all(saves);
}

function saveRoom(roomId, room) {
  room.dirty = false;
  syncRoomSnapshot(room);
  const { code, language, files, permissions, defaultRole } = room;

  room.savePromise = Room.updateOne(
    { roomId },
    {
      code,
      language,
      files,
      defaultRole,
      permissions: Object.fromEntries(permissions),
    }
  ).then(
    () => {
      console.log(`Salle ${roomId} sauvegardée (${code.length} caractères)`);
      return 'saved';
    },
    (error) => {
      room.dirty = true;
      console.error(`Sauvegarde de la salle ${roomId} impossible :`, error.message);
      return 'error';
    }
  );
  return room.savePromise;
}
