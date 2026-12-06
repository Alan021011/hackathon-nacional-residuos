// Relé de cámara: pone de acuerdo al celular y a la compu para el video directo
// y, si no logran conectarse, pasa cuadros sueltos como respaldo.
// Todo vive solo en memoria: no se guardan en disco ni en la base de datos.
import express from 'express'

const SALA = /^[a-z0-9]{8,16}$/
const MAX_SALAS = 50
const VIDA_MS = 60_000
const ESPERA_MS = 8_000
const FRESCO_MS = 5_000 // un cuadro más viejo ya no es "en vivo"
const SENAL_MS = 30_000 // una oferta de video más vieja ya no sirve
const TIPOS = ['oferta', 'respuesta']

export function crearRele({ ahora = Date.now, espera = ESPERA_MS } = {}) {
  const salas = new Map()
  const rutas = express.Router()

  function limpiar() {
    for (const [id, s] of salas) {
      if (ahora() - s.visto > VIDA_MS && !s.esperando.size && !s.oyentes.size) salas.delete(id)
    }
  }

  function sala(id) {
    let s = salas.get(id)
    if (!s) {
      limpiar()
      if (salas.size >= MAX_SALAS) return null
      s = { n: 0, cuadro: null, resultado: null, visto: ahora(), esperando: new Set(), senales: {}, oyentes: new Set() }
      salas.set(id, s)
    }
    s.visto = ahora()
    return s
  }

  function conSala(req, res, next) {
    if (!SALA.test(req.params.sala)) return res.status(400).json({ error: 'Código de sala inválido.' })
    req.sala = sala(req.params.sala)
    if (!req.sala) return res.status(503).json({ error: 'Hay demasiadas salas abiertas.' })
    next()
  }

  const enviar = (res, s) => res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'X-Cuadro': String(s.n) }).send(s.cuadro)

  // El celular sube un cuadro y recibe en la respuesta lo último que vio el panel.
  rutas.post('/api/camara/:sala/cuadro', conSala, express.raw({ type: 'image/jpeg', limit: '400kb' }), (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Se esperaba una imagen JPG.' })
    const s = req.sala
    // Con varios envíos a la vez, un cuadro puede llegar después de uno más nuevo: se descarta.
    const marca = Number(req.get('x-marca')) || 0
    if (marca && marca <= s.marca && ahora() - s.hora < FRESCO_MS) return res.json({ n: s.n, resultado: s.resultado })
    s.marca = marca
    s.n += 1
    s.cuadro = req.body
    s.hora = ahora()
    for (const responder of s.esperando) responder()
    res.json({ n: s.n, resultado: s.resultado })
  })

  // El panel pide un cuadro más nuevo que `desde`; si no hay, la respuesta espera a que llegue.
  rutas.get('/api/camara/:sala/cuadro', conSala, (req, res) => {
    const s = req.sala
    const desde = Number(req.query.desde) || 0
    // `desde` mayor que `n` significa que el servidor se reinició: se entrega lo que haya.
    if (s.cuadro && s.n !== desde && ahora() - s.hora < FRESCO_MS) return enviar(res, s)
    const terminar = () => {
      clearTimeout(reloj)
      s.esperando.delete(responder)
    }
    const responder = () => {
      terminar()
      enviar(res, s)
    }
    const reloj = setTimeout(() => {
      terminar()
      res.status(204).end()
    }, espera)
    s.esperando.add(responder)
    res.on('close', terminar)
  })

  rutas.post('/api/camara/:sala/resultado', conSala, express.json({ limit: '4kb' }), (req, res) => {
    const { nivel, texto } = req.body ?? {}
    if (typeof nivel !== 'string' || typeof texto !== 'string') return res.status(400).json({ error: 'Resultado inválido.' })
    req.sala.resultado = { nivel: nivel.slice(0, 20), texto: texto.slice(0, 300) }
    res.status(204).end()
  })

  // Señalización WebRTC: cada lado deja su descripción y el otro la recoge.
  function conTipo(req, res, next) {
    if (!TIPOS.includes(req.params.tipo)) return res.status(404).json({ error: 'No existe.' })
    next()
  }

  rutas.post('/api/camara/:sala/senal/:tipo', conSala, conTipo, express.json({ limit: '32kb' }), (req, res) => {
    const { id, sdp } = req.body ?? {}
    if (typeof id !== 'string' || !id || id.length > 64 || typeof sdp !== 'string' || !sdp) return res.status(400).json({ error: 'Señal inválida.' })
    req.sala.senales[req.params.tipo] = { id, sdp, hora: ahora() }
    for (const revisar of req.sala.oyentes) revisar()
    res.status(204).end()
  })

  // Entrega una señal reciente distinta de `visto`; si no hay, la respuesta espera.
  rutas.get('/api/camara/:sala/senal/:tipo', conSala, conTipo, (req, res) => {
    const s = req.sala
    const nueva = () => {
      const m = s.senales[req.params.tipo]
      return m && m.id !== req.query.visto && ahora() - m.hora < SENAL_MS ? { id: m.id, sdp: m.sdp } : null
    }
    res.set('Cache-Control', 'no-store')
    if (nueva()) return res.json(nueva())
    const terminar = () => {
      clearTimeout(reloj)
      s.oyentes.delete(revisar)
    }
    const revisar = () => {
      const m = nueva()
      if (!m) return
      terminar()
      res.json(m)
    }
    const reloj = setTimeout(() => {
      terminar()
      res.status(204).end()
    }, espera)
    s.oyentes.add(revisar)
    res.on('close', terminar)
  })

  return rutas
}
