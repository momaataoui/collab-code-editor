import mongoose from 'mongoose';

// Connexion à MongoDB avec Mongoose.
// L'adresse de la base vient de la variable d'environnement MONGO_URI (fichier .env).
export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    console.error('❌ MONGO_URI manquant : copiez .env.example en .env');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri);
    console.log(`✅ MongoDB connecté : ${mongoose.connection.name}`);
  } catch (error) {
    console.error('❌ Connexion MongoDB impossible :', error.message);
    process.exit(1);
  }
}

// Renvoie true si la connexion MongoDB est active (readyState 1 = connecté).
export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}
