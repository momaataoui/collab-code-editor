import mongoose from 'mongoose';

// Langages acceptés (les mêmes que dans la liste déroulante du frontend)
export const LANGUAGES = ['javascript', 'python', 'java'];

// Schéma d'une salle : décrit la forme des documents de la collection "rooms".
const roomSchema = new mongoose.Schema(
  {
    // Identifiant court partagé entre les participants (ex. : "K7M2QX")
    roomId: {
      type: String,
      required: true,
      unique: true, // MongoDB refuse deux salles avec le même roomId
    },
    // Contenu de l'éditeur
    code: {
      type: String,
      default: "console.log('Hello World');\n",
    },
    // Langage choisi pour la coloration syntaxique
    language: {
      type: String,
      enum: LANGUAGES,
      default: 'javascript',
    },
  },
  {
    // Ajoute automatiquement createdAt et updatedAt
    timestamps: true,
  }
);

// Mongoose crée la collection "rooms" (nom du modèle au pluriel, en minuscules)
const Room = mongoose.model('Room', roomSchema);

export default Room;
