import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // En desarrollo, la API corre aparte (npm run dev levanta las dos).
    proxy: { '/api': 'http://localhost:3001' },
  },
})
