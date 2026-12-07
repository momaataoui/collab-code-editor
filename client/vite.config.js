import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Toute requête vers /api est transmise au backend Express.
    // Le frontend peut donc écrire fetch('/api/...') sans indiquer le port 5000.
    proxy: {
      '/api': 'http://localhost:5000',
      // Connexion Socket.IO transmise au backend. "ws: true" active le passage des WebSockets.
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
      },
    },
  },
})
