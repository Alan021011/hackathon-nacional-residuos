// Servidor para la demo celular -> compu: web compilada + relé de cámara, sin base de datos.
// Escucha solo en esta computadora; el celular entra por un túnel https.
import express from 'express'
import { fileURLToPath } from 'node:url'
import { crearRele } from './camara.js'

const PUERTO = Number(process.env.PANEL_PORT) || 5444
const estaticos = fileURLToPath(new URL('../dist', import.meta.url))
const app = express()

// Aislamiento de origen: permite que el detector use varios hilos del procesador.
app.use((req, res, next) => {
  res.set({ 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' })
  next()
})

// Enlace público para el código QR: variable URL_PUBLICA o el que informa cloudflared.
app.get('/api/enlace', async (req, res) => {
  if (process.env.URL_PUBLICA) return res.json({ url: process.env.URL_PUBLICA })
  for (let puerto = 20241; puerto <= 20245; puerto++) {
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/quicktunnel`, { signal: AbortSignal.timeout(500) })
      const { hostname } = await r.json()
      if (hostname) return res.json({ url: `https://${hostname}` })
    } catch {
      // No hay túnel en este puerto.
    }
  }
  res.json({ url: null })
})

app.use(crearRele())
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))
app.use(express.static(estaticos))
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: 'No se pudo procesar el pedido.' }))

app.listen(PUERTO, '127.0.0.1', () => console.log(`Panel en http://localhost:${PUERTO}/#panel`))
