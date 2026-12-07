# Collab Code Editor

Éditeur de code collaboratif en temps réel (stack MERN + Socket.IO + Monaco Editor). Projet académique, MVP.

Plusieurs utilisateurs rejoignent une même salle grâce à un identifiant (ex. : `K7M2QX`) et modifient ensemble le même code, en voyant les changements des autres presque instantanément.

## Structure

```text
collab-code-editor/
├── client/                          # Frontend React (Vite) — port 5173
│   ├── src/
│   │   ├── main.jsx                 # Point d'entrée (routeur + configuration Monaco)
│   │   ├── App.jsx                  # Routes : "/" et "/room/:roomId"
│   │   ├── monaco-setup.js          # Charge Monaco depuis node_modules (fonctionne hors ligne)
│   │   ├── socket.js                # Connexion Socket.IO
│   │   ├── api/rooms.js             # Appels à l'API REST (créer / récupérer une salle)
│   │   ├── utils/username.js        # Mémorise le pseudonyme (sessionStorage)
│   │   ├── pages/
│   │   │   ├── HomePage.jsx         # Accueil : pseudo, Create Room, Join Room
│   │   │   └── RoomPage.jsx         # Salle : éditeur + participants, temps réel
│   │   ├── components/
│   │   │   ├── CodeEditor.jsx       # Monaco Editor
│   │   │   ├── LanguageSelector.jsx # JavaScript / Python / Java
│   │   │   └── ParticipantsList.jsx # Barre latérale des participants
│   │   └── index.css
│   └── vite.config.js               # Proxy /api et /socket.io -> backend
└── server/                          # Backend Node.js / Express + Socket.IO — port 5000
    ├── src/
    │   ├── index.js                 # Point d'entrée : Express + Socket.IO sur le même serveur
    │   ├── config/db.js             # Connexion MongoDB (Mongoose)
    │   ├── models/Room.js           # Modèle de la collection "rooms"
    │   ├── routes/rooms.js          # API REST des salles
    │   ├── utils/generateRoomId.js  # Identifiant de salle à 6 caractères
    │   └── socket/
    │       ├── handlers.js          # Événements Socket.IO
    │       └── roomStore.js         # État en mémoire des salles ouvertes
    └── .env.example                 # Variables d'environnement à copier en .env
```

## Prérequis

- Node.js 18+ (testé avec 22)
- MongoDB Community Server installé en local (service Windows démarré)

## Lancer le projet en local

```bash
# 1. Backend
cd server
npm install
cp .env.example .env      # Windows PowerShell : Copy-Item .env.example .env
npm run dev               # http://localhost:5000

# 2. Frontend (dans un second terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

Ouvrir <http://localhost:5173>, saisir un pseudonyme et cliquer sur **Create Room**. Pour tester la collaboration, rejoindre la même salle depuis un deuxième onglet (ou une fenêtre de navigation privée) avec un autre pseudonyme.

## API REST

| Méthode | Route                | Rôle                | Réponse                                          |
| ------- | -------------------- | ------------------- | ------------------------------------------------ |
| `GET`   | `/api/health`        | État du serveur     | `{ status, database }`                           |
| `POST`  | `/api/rooms`         | Créer une salle     | `201` `{ roomId }`                               |
| `GET`   | `/api/rooms/:roomId` | Récupérer une salle | `200` `{ roomId, code, language, ... }` ou `404` |

## Événements Socket.IO

| Événement             | Sens                          | Données                  | Rôle                                         |
| --------------------- | ----------------------------- | ------------------------ | -------------------------------------------- |
| `join-room`           | client → serveur              | `{ roomId, username }`   | Entrer dans une salle                        |
| `room-state`          | serveur → nouvel arrivant     | `{ code, language }`     | Code et langage actuels de la salle          |
| `code-change`         | client → serveur → les autres | `{ roomId, code }`       | Partager une modification du code            |
| `language-change`     | client → serveur → les autres | `{ roomId, language }`   | Partager le changement de langage            |
| `participants-update` | serveur → toute la salle      | `[{ id, username }]`     | Liste des participants connectés             |
| `room-error`          | serveur → client              | `{ message }`            | Salle introuvable ou données invalides       |
| `save-status`         | serveur → toute la salle      | `{ status }`             | `saved` ou `error` après l'écriture en base  |
| `disconnect`          | automatique                   |                          | Départ d'un participant                      |

**Anti-boucle :** une modification reçue du serveur met seulement à jour l'état React ; Monaco n'appelle pas `onChange` pour ces mises à jour, donc elle n'est jamais renvoyée. Côté serveur, `socket.to(roomId)` diffuse à tous les membres de la salle **sauf** l'expéditeur.

## Sauvegarde automatique

Le serveur garde le code de chaque salle ouverte en mémoire et l'écrit dans MongoDB avec un **debounce** : la sauvegarde a lieu 1,5 s après la dernière modification, et non à chaque frappe (taper 50 caractères d'affilée = une seule écriture).

| Situation                                 | Sauvegarde                                   |
| ----------------------------------------- | -------------------------------------------- |
| Modification du code ou du langage        | 1,5 s après la dernière modification         |
| Départ du dernier participant de la salle | Immédiate, avant de libérer la mémoire       |
| Arrêt du serveur (Ctrl+C)                 | Immédiate, pour toutes les salles en attente |

En rejoignant une salle, le code et le langage sont chargés depuis MongoDB. L'indicateur « Sauvegarde… / ✓ Sauvegardé » de la barre du haut suit l'événement `save-status`.

## Limites connues (synchronisation simple)

Le MVP envoie le **document complet** à chaque modification. Ce choix est simple et suffisant pour un usage normal, mais il a des limites :

- **Modifications simultanées sur la même zone :** si deux personnes tapent au même endroit au même instant, la dernière version reçue par le serveur écrase l'autre et quelques caractères peuvent être perdus. Une synchronisation avancée nécessiterait un algorithme OT ou CRDT (ex. : Yjs), volontairement exclu du MVP.
- **Coupure réseau :** ce qui est tapé pendant une déconnexion est remplacé par le code du serveur à la reconnexion.
- **Arrêt brutal du serveur :** en cas de plantage (et non d'un arrêt normal avec Ctrl+C), les modifications des 1,5 dernières secondes, pas encore écrites dans MongoDB, sont perdues.

## Feuille de route

- [x] Étape 1 — Initialisation (React, Express, MongoDB)
- [x] Étape 2 — Interface de l'éditeur (Monaco)
- [x] Étape 3 — Gestion des salles
- [x] Étape 4 — Socket.IO et collaboration
- [x] Étape 5 — Sauvegarde MongoDB
- [ ] Étape 6 — Tests et présentation
