import { Router } from 'express';
import Room from '../models/Room.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { generateRoomId } from '../utils/generateRoomId.js';

const router = Router();

const DUPLICATE_KEY_ERROR = 11000;
const MAX_ATTEMPTS = 5;
const ROOM_ID_REGEX = /^[A-Z0-9]{6}$/;

// Limite simple en mémoire : max 20 créations de salle par IP par minute
const CREATE_WINDOW_MS = 60_000;
const MAX_CREATES_PER_WINDOW = 20;
const createRequestsByIp = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (createRequestsByIp.get(ip) ?? []).filter((t) => now - t < CREATE_WINDOW_MS);
  if (timestamps.length >= MAX_CREATES_PER_WINDOW) {
    createRequestsByIp.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  createRequestsByIp.set(ip, timestamps);
  return false;
}

// GET /api/rooms : tableau de bord de l'utilisateur connecté
router.get('/', requireAuth, async (req, res) => {
  const userId = req.user.sub;
  const rooms = await Room.find({
    $or: [{ ownerId: userId }, { [`permissions.${userId}`]: { $exists: true } }],
  })
    .select('roomId name language ownerId createdAt updatedAt')
    .sort({ updatedAt: -1 })
    .limit(50);

  res.json({
    rooms: rooms.map((r) => ({
      roomId: r.roomId,
      name: r.name,
      language: r.language,
      isOwner: Boolean(r.ownerId && r.ownerId.toString() === userId),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  });
});

// POST /api/rooms : crée une nouvelle salle (invité ou connecté)
router.post('/', optionalAuth, async (req, res) => {
  if (isRateLimited(req.ip)) {
    return res.status(429).json({ message: 'Trop de requêtes, veuillez patienter' });
  }

  const name = String(req.body?.name ?? 'Salle sans titre').trim().slice(0, 60) || 'Salle sans titre';

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const room = await Room.create({
        roomId: generateRoomId(),
        name,
        ownerId: req.user?.sub || null,
      });
      return res.status(201).json({
        roomId: room.roomId,
        name: room.name,
      });
    } catch (error) {
      if (error.code !== DUPLICATE_KEY_ERROR) throw error;
    }
  }
  res.status(500).json({ message: 'Impossible de générer un identifiant unique' });
});

// GET /api/rooms/:roomId : renvoie une salle ou 400/404
router.get('/:roomId', async (req, res) => {
  const roomId = req.params.roomId.trim().toUpperCase();
  if (!ROOM_ID_REGEX.test(roomId)) {
    return res.status(400).json({ message: 'Identifiant de salle invalide' });
  }

  const room = await Room.findOne({ roomId });
  if (!room) {
    return res.status(404).json({ message: 'Salle introuvable' });
  }

  res.json({
    roomId: room.roomId,
    name: room.name,
    code: room.code,
    language: room.language,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  });
});

// DELETE /api/rooms/:roomId : supprime une salle (hôte uniquement)
router.delete('/:roomId', requireAuth, async (req, res) => {
  const roomId = req.params.roomId.trim().toUpperCase();
  if (!ROOM_ID_REGEX.test(roomId)) {
    return res.status(400).json({ message: 'Identifiant de salle invalide' });
  }

  const room = await Room.findOne({ roomId });
  if (!room) {
    return res.status(404).json({ message: 'Salle introuvable' });
  }

  if (!room.ownerId || room.ownerId.toString() !== req.user.sub) {
    return res.status(403).json({ message: 'Seul le créateur peut supprimer cette salle' });
  }

  await Room.deleteOne({ _id: room._id });
  res.json({ deleted: true });
});

export default router;
