import { Router } from 'express';
import Room from '../models/Room.js';
import { generateRoomId } from '../utils/generateRoomId.js';

const router = Router();

// Code d'erreur renvoyé par MongoDB quand une valeur "unique" existe déjà
const DUPLICATE_KEY_ERROR = 11000;
const MAX_ATTEMPTS = 5;

// POST /api/rooms : crée une nouvelle salle et renvoie son identifiant.
router.post('/', async (req, res) => {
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
