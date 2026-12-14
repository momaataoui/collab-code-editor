import 'dotenv/config';
import { createServer } from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDB, isDBConnected } from './config/db.js';
import authRouter from './routes/auth.js';
import roomsRouter from './routes/rooms.js';
import { registerSocketHandlers } from './socket/handlers.js';
import { saveAllRooms } from './socket/roomStore.js';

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

// Routes d'authentification et des salles
app.use('/api/auth', authRouter);
app.use('/api/rooms', roomsRouter);

// Gestionnaire d'erreurs Express : renvoie toujours du JSON propre en cas d'erreur serveur
app.use((err, req, res, _next) => {
  console.error('❌ Erreur API :', err.message);
  res.status(500).json({ message: 'Erreur interne du serveur' });
});

// Un seul serveur HTTP partagé par Express (API REST) et Socket.IO (temps réel),
// tous les deux sur le port 5000.
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CLIENT_URL },
});
registerSocketHandlers(io);

// On se connecte d'abord à MongoDB, puis on démarre le serveur HTTP
async function start() {
  await connectDB();
  httpServer.listen(PORT, () => {
    console.log(`🚀 Serveur lancé sur http://localhost:${PORT}`);
  });
}

// Arrêt du serveur (Ctrl+C) : on sauvegarde les salles en attente avant de quitter,
// pour ne pas perdre les dernières modifications pas encore écrites dans MongoDB.
let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('⏳ Arrêt du serveur : sauvegarde des salles en cours…');
  await saveAllRooms();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();
