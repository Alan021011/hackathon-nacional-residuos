// Servidor para la demo celular -> compu: web compilada + relé de cámara. No tiene base de datos: los pedidos de datos
// (contenedores, eventos, rutas, reportes…) pasan al servidor principal de CICLO (npm start, puerto 3001).
// Escucha solo en esta computadora; el celular entra por un túnel https.
import express from 'express'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { crearRele } from './camara.js'
import { rutaEnlace, rutaInstancia } from './enlace.js'

const PUERTO = Number(process.env.PANEL_PORT) || 5444
const estaticos = fileURLToPath(new URL('../dist', import.meta.url))
const API = new URL(process.env.CICLO_API || 'http://127.0.0.1:3001')
const app = express()

// Aislamiento de origen: permite que el detector use varios hilos del procesador.
app.use((req, res, next) => {
  res.set({ 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' })
  next()
})

// Enlace público para el código QR.
app.get('/api/enlace', rutaEnlace)
app.get('/api/instancia', rutaInstancia)

app.use(crearRele())
// Lo demás de /api va al servidor principal, tal cual (también el canal de eventos en vivo, que queda abierto).
app.use('/api', (req, res) => {
  const pedido = http.request(
    { host: API.hostname, port: API.port, path: req.originalUrl, method: req.method, headers: { ...req.headers, host: API.host } },
    (r) => {
      res.writeHead(r.statusCode, r.headers)
      r.pipe(res)
    },
  )
  pedido.on('error', () => {
    if (!res.headersSent) res.status(502).json({ error: 'El servidor de CICLO no está encendido. Córrelo con npm start.' })
  })
  // Si el navegador se va (por ejemplo, cierra el canal de eventos), se corta también el pedido al servidor.
  res.on('close', () => pedido.destroy())
  req.pipe(pedido)
})
app.use(express.static(estaticos))
// Páginas de la app (pantalla del bote /contenedor/…, etiqueta NFC /d/…): las resuelve la web.
app.get(/^(?!\/api).*/, (req, res) => res.sendFile('index.html', { root: estaticos }))
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: 'No se pudo procesar el pedido.' }))

app.listen(PUERTO, '127.0.0.1', () => console.log(`Panel en http://localhost:${PUERTO}/#panel`))
