import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const puertoWeb = Number(process.env.WEB_PORT) || 5173
const api = process.env.API_PROXY || 'http://localhost:3001'

export default defineConfig({
  plugins: [react()],
  server: {
    port: puertoWeb,
    host: true,
    // Permite entrar por el enlace público del túnel (trycloudflare.com) en desarrollo.
    allowedHosts: true,
    // En desarrollo, la API corre aparte (npm run dev levanta las dos).
    proxy: { '/api': api },
  },
})
