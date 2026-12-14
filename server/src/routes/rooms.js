import { Router } from 'express';
import Room from '../models/Room.js';
import { generateRoomId } from '../utils/generateRoomId.js';

const router = Router();

// Code d'erreur renvoyé par MongoDB quand une valeur "unique" existe déjà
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

// POST /api/rooms : crée une nouvelle salle et renvoie son identifiant.
router.post('/', async (req, res) => {
  if (isRateLimited(req.ip)) {
    return res.status(429).json({ message: 'Trop de requêtes, veuillez patienter' });
  }

  // Avec plus d'un milliard de combinaisons, un doublon est très rare.
  // Mais si l'identifiant tiré existe déjà, on en tire simplement un autre.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const room = await Room.create({ roomId: generateRoomId() });
      return res.status(201).json({ roomId: room.roomId });
    } catch (error) {
      if (error.code !== DUPLICATE_KEY_ERROR) throw error;
    }
  }
  res.status(500).json({ message: 'Impossible de générer un identifiant unique' });
});

// GET /api/rooms/:roomId : renvoie une salle (code, langage...) ou 404 si elle n'existe pas.
router.get('/:roomId', async (req, res) => {
  // On accepte "k7m2qx" comme "K7M2QX"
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
    code: room.code,
    language: room.language,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  });
});

export default router;
