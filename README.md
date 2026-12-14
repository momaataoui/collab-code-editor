# Collab Code Editor

Éditeur de code collaboratif en temps réel (stack MERN + Socket.IO + Yjs CRDT + Monaco Editor). Projet académique.

Plusieurs utilisateurs rejoignent une même salle grâce à un identifiant (ex. : `K7M2QX`) et modifient ensemble le même code simultanément sans conflit, tout en voyant les curseurs, les pointeurs souris et l'activité des autres participants en temps réel.

## Fonctionnalités principales

- **Édition collaborative sans conflit (CRDT Yjs)** : fusion déterministe des frappes simultanées avec préservation du curseur local et récupération des modifications hors ligne à la reconnexion.
- **Curseurs et pointeurs souris en temps réel** : chaque participant possède une couleur dédiée partagée entre la liste des participants, son curseur texte (avec badge de nom) et son pointeur souris en direct.
- **Indicateur de frappe et notifications** : affiche quel participant est en train d'écrire et notifie les arrivées/départs.
- **Chat en temps réel** : messagerie instantanée intégrée à la barre latérale redimensionnable de la salle.
- **Coloration syntaxique multi-langages** : JavaScript, Python, Java (Monaco Editor embarqué hors ligne).
- **Thème sombre / clair et interface responsive** : bascule de thème mémorisée et mise en page adaptée aux écrans étroits.
- **Multi-fichiers et onglets** : création, bascule et suppression de plusieurs fichiers par salle.
- **Exécution de code isolée et console partagée** : exécution JavaScript, Python et Java dans un dossier temporaire isolé (timeout 5 s) avec sortie diffusée à toute la salle.
- **Historique des versions** : sauvegarde d'instantanés et restauration d'une version antérieure.
- **Authentification JWT, tableau de bord et permissions** : accès invité toujours disponible, ou compte connecté pour gérer ses salles sauvegardées et les rôles (`Hôte`, `Éditeur`, `Lecteur`).
- **Actions rapides** : copier le lien de la salle, importer un fichier (`.js`, `.py`, `.java`, `.txt`), télécharger le code, quitter la salle.
- **Validation et sécurité** : contrôle du format des identifiants de salle (6 caractères alphanumériques), limitation de création de salles (rate limiting) et vérification d'appartenance à la salle sur Socket.IO.
- **Sauvegarde automatique MongoDB** : persistance avec debounce et sauvegarde immédiate au départ du dernier participant ou à l'arrêt du serveur.

## Structure

```text
collab-code-editor/
├── client/                          # Frontend React (Vite) — port 5173
│   ├── public/
│   │   └── favicon.svg              # Icône vectorielle de l'application
│   ├── src/
│   │   ├── main.jsx                 # Point d'entrée (routeur, thème initial, Monaco)
│   │   ├── App.jsx                  # Routes : "/" et "/room/:roomId"
│   │   ├── monaco-setup.js          # Charge Monaco depuis node_modules (fonctionne hors ligne)
│   │   ├── socket.js                # Connexion Socket.IO
│   │   ├── api/
│   │   │   ├── auth.js              # Appels REST d'authentification
│   │   │   └── rooms.js             # Appels REST de gestion des salles
│   │   ├── utils/
│   │   │   ├── auth.js              # Stockage JWT et profil utilisateur (localStorage)
│   │   │   ├── username.js          # Mémorise le pseudonyme (sessionStorage)
│   │   │   └── colors.js            # Couleurs déterministes par participant
│   │   ├── pages/
│   │   │   ├── HomePage.jsx         # Accueil, connexion/inscription et tableau de bord
│   │   │   └── RoomPage.jsx         # Salle : Yjs, éditeur, barre redimensionnable, actions
│   │   ├── components/
│   │   │   ├── ChatPanel.jsx        # Messagerie instantanée de la salle
│   │   │   ├── CodeEditor.jsx       # Monaco Editor lié à Y.Text + curseurs distants
│   │   │   ├── ConsolePanel.jsx     # Console d'exécution partagée
│   │   │   ├── HistoryPanel.jsx     # Tiroir d'historique et restauration de versions
│   │   │   ├── Icons.jsx            # Icônes SVG inline partagées
│   │   │   ├── LanguageSelector.jsx # JavaScript / Python / Java
│   │   │   └── ParticipantsList.jsx # Liste des participants, rôles et frappe
│   │   └── index.css                # Système de design (thèmes sombre et clair)
│   └── vite.config.js               # Proxy /api et /socket.io -> backend
└── server/                          # Backend Node.js / Express + Socket.IO — port 5000
    ├── src/
    │   ├── index.js                 # Point d'entrée : Express + Socket.IO sur le même serveur
    │   ├── config/db.js             # Connexion MongoDB (Mongoose)
    │   ├── middleware/auth.js       # Signature / vérification JWT (requireAuth, optionalAuth)
    │   ├── models/
    │   │   ├── Room.js              # Modèle de la collection "rooms"
    │   │   └── User.js              # Modèle de la collection "users"
    │   ├── routes/
    │   │   ├── auth.js              # API REST d'authentification
    │   │   └── rooms.js             # API REST des salles
    │   ├── utils/
    │   │   ├── codeRunner.js        # Exécution isolée JS / Python / Java (timeout 5 s)
    │   │   └── generateRoomId.js    # Identifiant de salle à 6 caractères
    │   └── socket/
    │       ├── handlers.js          # Événements Socket.IO (Yjs, curseurs, souris, chat, run)
    │       └── roomStore.js         # État en mémoire (Y.Doc + debounce MongoDB)
    ├── tests/
    │   ├── codeRunner.test.js       # Tests unitaires sur l'exécution isolée
    │   ├── generateRoomId.test.js   # Tests unitaires sur la génération d'identifiants
    │   └── roomStore.test.js        # Tests unitaires sur le store, le debounce et Yjs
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

## Tests et vérifications

```bash
# Tests unitaires backend (node:test)
cd server
npm test

# Lint et build frontend
cd client
npm run lint
npm run build
```

## API REST

| Méthode | Route                | Rôle                | Réponse                                          |
| ------- | -------------------- | -------------------- | ------------------------------------------------ |
| `GET`   | `/api/health`        | État du serveur     | `{ status, database }`                           |
| `POST`  | `/api/rooms`         | Créer une salle     | `201` `{ roomId }` (ou `429` si limite dépassée) |
| `GET`   | `/api/rooms/:roomId` | Récupérer une salle | `200` `{ roomId, code, language, ... }`, `400` ou `404` |
| `DELETE` | `/api/rooms/:roomId` | Supprimer une salle (hôte) | `200` `{ deleted: true }` |

## Événements Socket.IO

| Événement             | Sens                          | Données                           | Rôle                                         |
| --------------------- | ----------------------------- | --------------------------------- | -------------------------------------------- |
| `join-room`           | client → serveur              | `{ roomId, username }`            | Entrer dans une salle                        |
| `room-state`          | serveur → nouvel arrivant     | `{ code, language, yjsState }`    | État Yjs et langage actuels de la salle      |
| `yjs-update`          | client → serveur → les autres | `{ roomId, update }` / `{ update, username }` | Synchronisation CRDT des modifications |
| `cursor-change`       | client → serveur → les autres | `{ roomId, position }` / `{ id, username, position }` | Position du curseur texte |
| `mouse-move`          | client → serveur → les autres | `{ roomId, x, y }` / `{ id, username, x, y }` | Position du pointeur souris (normalisée 0..1) |
| `language-change`     | client → serveur → les autres | `{ roomId, language }`            | Partager le changement de langage            |
| `chat-message`        | client → serveur → toute la salle | `{ roomId, text }` / `{ id, senderId, username, text, timestamp }` | Envoyer un message dans le chat |
| `room-notification`   | serveur → les autres          | `{ message }`                     | Notification d'arrivée ou de départ          |
| `participants-update` | serveur → toute la salle      | `[{ id, username }]`              | Liste des participants connectés             |
| `room-error`          | serveur → client              | `{ message }`                     | Salle introuvable ou données invalides       |
| `save-status`         | serveur → toute la salle      | `{ status }`                      | `saved` ou `error` après l'écriture en base  |
| `disconnect`          | automatique                   |                                   | Départ d'un participant                      |

**Anti-boucle :** côté client, les mises à jour Yjs distantes sont appliquées avec l'origine `'remote'` et un drapeau `isApplyingRemoteRef` empêche Monaco de réémettre les patchs reçus. Côté serveur, `socket.to(roomId)` diffuse à tous les membres de la salle **sauf** l'expéditeur.

## Sauvegarde automatique

Le serveur garde le `Y.Doc` et le code de chaque salle ouverte en mémoire et les écrit dans MongoDB avec un **debounce** : la sauvegarde a lieu 1,5 s après la dernière modification, et non à chaque frappe.

| Situation                                 | Sauvegarde                                   |
| ----------------------------------------- | -------------------------------------------- |
| Modification du code ou du langage        | 1,5 s après la dernière modification         |
| Départ du dernier participant de la salle | Immédiate, avant de libérer la mémoire       |
| Arrêt du serveur (Ctrl+C)                 | Immédiate, pour toutes les salles en attente |

En rejoignant une salle, l'état est chargé depuis MongoDB. L'indicateur « Sauvegarde… / Sauvegardé » de la barre du haut suit l'événement `save-status`.

## Architecture CRDT et limites connues

- **Édition simultanée sans conflit :** grâce à **Yjs**, deux utilisateurs peuvent taper au même instant (y compris sur la même ligne) sans perte ni écrasement.
- **Arrêt brutal du serveur :** en cas de plantage (et non d'un arrêt normal avec Ctrl+C), les modifications des 1,5 dernières secondes, pas encore écrites dans MongoDB, sont perdues.

## Feuille de route

- [x] Étape 1 — Initialisation (React, Express, MongoDB)
- [x] Étape 2 — Interface de l'éditeur (Monaco)
- [x] Étape 3 — Gestion des salles
- [x] Étape 4 — Socket.IO et collaboration
- [x] Étape 5 — Sauvegarde MongoDB
- [x] Étape 6 — Tests automatisés, CRDT Yjs, curseurs/souris et présentation

## Auteurs

- **MAATAOUI BELABBES Mohammed**
- **SAHRAOUI Youness**

*Encadré par M. JARRAR Abdessamad — ENSA Berrechid, Génie Informatique (Semestre 9).*
