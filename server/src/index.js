import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB, isDBConnected } from './config/db.js';
import roomsRouter from './routes/rooms.js';

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Middlewares
app.use(cors({ origin: CLIENT_URL })); // autorise le frontend React à appeler l'API
app.use(express.json()); // permet de lire le JSON envoyé dans le corps des requêtes

// Route de test : permet au frontend de vérifier que le backend et la base répondent
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: isDBConnected() ? 'connected' : 'disconnected',
  });
});

// Routes des salles : POST /api/rooms et GET /api/rooms/:roomId
app.use('/api/rooms', roomsRouter);

// On se connecte d'abord à MongoDB, puis on démarre le serveur HTTP
async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`🚀 Serveur lancé sur http://localhost:${PORT}`);
  });
}

start();
