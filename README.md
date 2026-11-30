# Collab Code Editor

Éditeur de code collaboratif en temps réel (stack MERN + Socket.IO + Monaco Editor). Projet académique, MVP.

## Structure

```
collab-code-editor/
├── client/                 # Frontend React (Vite) — port 5173
│   ├── src/
│   │   ├── App.jsx         # Page de test (étape 1)
│   │   ├── main.jsx
│   │   └── index.css
│   └── vite.config.js      # Proxy /api -> backend
└── server/                 # Backend Node.js / Express — port 5000
    ├── src/
    │   ├── index.js        # Point d'entrée Express
    │   └── config/db.js    # Connexion MongoDB (Mongoose)
    └── .env.example        # Variables d'environnement à copier en .env
```

## Prérequis

- Node.js 18+ (testé avec 22)
- MongoDB : installation locale **ou** cluster gratuit MongoDB Atlas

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

Ouvrir http://localhost:5173 : la page doit afficher « Backend : ok » et « MongoDB : connected ».

## Feuille de route

- [x] Étape 1 — Initialisation (React, Express, MongoDB)
- [ ] Étape 2 — Interface de l'éditeur (Monaco)
- [ ] Étape 3 — Gestion des salles
- [ ] Étape 4 — Socket.IO et collaboration
- [ ] Étape 5 — Sauvegarde MongoDB
- [ ] Étape 6 — Tests et présentation
