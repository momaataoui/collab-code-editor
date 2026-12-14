import mongoose from 'mongoose';

// Langages acceptés (les mêmes que dans la liste déroulante du frontend)
export const LANGUAGES = ['javascript', 'python', 'java'];
export const ROLES = ['editor', 'viewer'];

const fileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    language: { type: String, enum: LANGUAGES, default: 'javascript' },
    content: { type: String, default: '' },
  },
  { _id: false }
);

const versionSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 80, default: 'Instantané' },
    savedBy: { type: String, trim: true, maxlength: 20, default: 'Système' },
    files: { type: [fileSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

// Schéma d'une salle : décrit la forme des documents de la collection "rooms".
const roomSchema = new mongoose.Schema(
  {
    // Identifiant court partagé entre les participants (ex. : "K7M2QX")
    roomId: {
      type: String,
      required: true,
      unique: true, // MongoDB refuse deux salles avec le même roomId
    },
    name: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Salle sans titre',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    defaultRole: {
      type: String,
      enum: ROLES,
      default: 'editor',
    },
    permissions: {
      type: Map,
      of: { type: String, enum: ROLES },
      default: () => new Map(),
    },
    // Contenu principal (conservé pour compatibilité et accès rapide)
    code: {
      type: String,
      default: "console.log('Hello World');\n",
    },
    language: {
      type: String,
      enum: LANGUAGES,
      default: 'javascript',
    },
    // Support multi-fichiers
    files: {
      type: [fileSchema],
      default: () => [
        {
          name: 'main.js',
          language: 'javascript',
          content: "console.log('Hello World');\n",
        },
      ],
    },
    // Historique des versions (max 20)
    versions: {
      type: [versionSchema],
      default: () => [],
    },
  },
  {
    timestamps: true,
  }
);

const Room = mongoose.model('Room', roomSchema);

export default Room;
