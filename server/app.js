import express from 'express'
import { CENTRO_DEMO, llenadoSimulado } from './contenedores.js'
import { trazarRuta, validarPuntos } from './trazado.js'
import { randomUUID } from 'node:crypto'
import { buscarDireccion, coordenadasDeTexto, esEnlaceDeMaps, lugaresCerca, resolverEnlace } from './mapas.js'
import { existsSync } from 'node:fs'
import { crearRele } from './camara.js'
import { rutaEnlace, rutaInstancia } from './enlace.js'
import { validarDeposito, validarEntrega, validarReporte, validarPunto, validarRecojo, validarRespuesta, validarRevision, validarSolicitud } from './validar.js'

// Canal de eventos (Server-Sent Events): avisa a todos los celulares conectados cuando algo cambia.
function crearEventos() {
  const clientes = new Set()
  return {
    conectar(req, res) {
      res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
      res.flushHeaders()
      res.write('retry: 3000\n\n')
      clientes.add(res)
      const latido = setInterval(() => res.write(': latido\n\n'), 25000)
      req.on('close', () => {
        clearInterval(latido)
        clientes.delete(res)
      })
    },
    emitir(tipo, datos) {
      const mensaje = `event: ${tipo}\ndata: ${JSON.stringify(datos)}\n\n`
      for (const res of clientes) res.write(mensaje)
    },
    cerrarTodos() {
      for (const res of clientes) res.end()
      clientes.clear()
    },
  }
}

export function crearApp(db, { estaticos, direcciones = [], red = {} } = {}) {
  const app = express()
  const eventos = crearEventos()
  app.use(crearRele())
  app.use(express.json({ limit: '20kb' }))

  const invalido = (res, errores) => res.status(400).json({ error: 'Datos inválidos.', errores })

  app.get('/api/salud', (req, res) => res.json({ ok: true }))
  // Enlace https del túnel para el QR de la pestaña En vivo (también funciona con la app completa, no solo con el panel).
  app.get('/api/enlace', rutaEnlace)
  app.get('/api/instancia', rutaInstancia)
  app.get('/api/eventos', (req, res) => eventos.conectar(req, res))

  app.get('/api/estado', (req, res) => {
    res.json({ solicitudes: db.listarSolicitudes(), puntos: db.listarPuntos(), revisiones: db.listarRevisiones() })
  })

  app.post('/api/solicitudes', (req, res) => {
    const v = validarSolicitud(req.body)
    if (!v.ok) return invalido(res, v.errores)
    const { creada, solicitud } = db.crearSolicitud(v.valor)
    if (creada) eventos.emitir('solicitud', solicitud)
    res.status(creada ? 201 : 200).json(solicitud)
  })

  app.patch('/api/solicitudes/:id', (req, res) => {
    const v = validarRespuesta(req.body)
    if (!v.ok) return invalido(res, v.errores)
    const { cambiada, solicitud } = db.responder(req.params.id, v.valor)
    if (!solicitud) return res.status(404).json({ error: 'No existe la solicitud.' })
    if (!cambiada) {
      // Reintento del mismo celular: ya tiene ese estado, no es un error.
      if (solicitud.estado === v.valor) return res.json(solicitud)
      return res.status(409).json({ error: `La solicitud ya fue ${solicitud.estado}.`, solicitud })
    }
    eventos.emitir('solicitud', solicitud)
    res.json(solicitud)
  })

  app.post('/api/puntos', (req, res) => {
    const v = validarPunto(req.body)
    if (!v.ok) return invalido(res, v.errores)
    if (db.crearPunto(v.valor)) eventos.emitir('punto', v.valor)
    res.status(201).json(v.valor)
  })

  app.post('/api/revisiones', (req, res) => {
    const v = validarRevision(req.body)
    if (!v.ok) return invalido(res, v.errores)
    if (db.crearRevision(v.valor)) eventos.emitir('revision', v.valor)
    res.status(201).json(v.valor)
  })

  // Contenedores: el peso llega del "sensor" (por ahora, toques NFC que simulan la celda de carga).
  const panel = () => ({
    contenedores: db.listarContenedores(),
    alertas: db.listarAlertas(),
    totales: db.totales(),
    recojos: db.listarRecojos(),
    carga: db.cargaSinEntregar(),
    entregas: db.listarEntregas(),
    centro: CENTRO_DEMO,
  })
  app.get('/api/contenedores', (req, res) => res.json({ ...panel(), direcciones }))

  app.post('/api/contenedores/:id/depositos', (req, res) => {
    const c = db.obtenerContenedor(req.params.id)
    if (!c) return res.status(404).json({ error: 'No existe el contenedor.' })
    const v = validarDeposito(req.body)
    if (!v.ok) return invalido(res, v.errores)
    const r = db.registrarDeposito({ ...v.valor, kg: v.valor.kg ?? c.kgPorDeposito, contenedor: c.id })
    if (r.nuevo) eventos.emitir('contenedores', panel())
    res.status(r.nuevo ? 201 : 200).json(r)
  })

  app.post('/api/contenedores/:id/recojos', (req, res) => {
    if (!db.obtenerContenedor(req.params.id)) return res.status(404).json({ error: 'No existe el contenedor.' })
    const v = validarRecojo(req.body)
    if (!v.ok) return invalido(res, v.errores)
    const r = db.registrarRecojo({ ...v.valor, contenedor: req.params.id })
    if (r.nuevo) eventos.emitir('contenedores', panel())
    res.status(r.nuevo ? 201 : 200).json(r)
  })

  // El centro de compostaje confirma lo que recibió de toda la carga que trae el operador.
  app.post('/api/entregas', (req, res) => {
    const v = validarEntrega(req.body)
    if (!v.ok) return invalido(res, v.errores)
    if (db.cargaSinEntregar().n === 0 && v.valor.kgRecibido + v.valor.kgRechazado > 0) {
      const repetida = db.listarEntregas().some((x) => x.id === v.valor.id)
      if (!repetida) return res.status(409).json({ error: 'No hay carga pendiente de entregar.' })
    }
    const r = db.registrarEntrega(v.valor)
    if (r.nuevo) eventos.emitir('contenedores', panel())
    res.status(r.nuevo ? 201 : 200).json(r)
  })

  // Simulación: llena varios contenedores de ejemplo a distintos niveles (los de "excluir" quedan para los toques NFC).
  // Cada llenado es un depósito normal, así que las alertas de recojo se abren igual que con un sensor.
  app.post('/api/demo/llenar', (req, res) => {
    const excluir = Array.isArray(req.body?.excluir) ? req.body.excluir.filter((x) => typeof x === 'string').slice(0, 50) : []
    const llenados = llenadoSimulado(db.listarContenedores(), excluir)
    const alertas = []
    for (const { id, kg } of llenados) {
      const r = db.registrarDeposito({ id: `sim-${randomUUID()}`, contenedor: id, kg, fuente: 'simulacion' })
      if (r.alerta) alertas.push(id)
    }
    if (llenados.length) eventos.emitir('contenedores', panel())
    res.json({ llenados, alertas })
  })

  // Trazado por calles de la ruta que armó el planificador (orden ya decidido en el navegador).
  app.post('/api/rutas/trazar', async (req, res) => {
    const puntos = validarPuntos(req.body?.puntos)
    if (!puntos) return invalido(res, ['Envía entre 2 y 25 puntos con lat y lng.'])
    res.json(await trazarRuta(puntos, red))
  })

  // Reinicio de la demo (antes de presentar). La pantalla pide confirmación.
  app.post('/api/demo/reiniciar', (req, res) => {
    db.reiniciarDemo()
    eventos.emitir('contenedores', panel())
    eventos.emitir('reinicio', {})
    res.json({ ok: true })
  })

  // CICLO MAPS: de lo que escribe la persona (enlace de Google Maps, coordenadas o dirección) a un punto del mapa.
  app.get('/api/mapas/ubicar', async (req, res) => {
    const q = String(req.query.q ?? '').trim()
    if (!q || q.length > 600) return invalido(res, ['Escribe una dirección, unas coordenadas o un enlace de Google Maps.'])
    try {
      const coordenadas = coordenadasDeTexto(q)
      if (coordenadas) return res.json({ resultados: [{ ...coordenadas, nombre: 'Coordenadas escritas' }], via: 'coordenadas' })
      if (esEnlaceDeMaps(q)) {
        const punto = await resolverEnlace(q, red)
        return res.json({ resultados: punto ? [{ ...punto, nombre: punto.nombre ?? 'Enlace de Google Maps' }] : [], via: 'enlace' })
      }
      res.json({ resultados: await buscarDireccion(q, red), via: 'busqueda' })
    } catch (error) {
      console.warn('ubicar:', error.message)
      res.status(502).json({ error: 'No se pudo consultar el buscador de direcciones. Prueba con un enlace o coordenadas.' })
    }
  })

  app.get('/api/reportes', (req, res) => res.json({ reportes: db.listarReportes() }))
  app.post('/api/reportes', (req, res) => {
    const v = validarReporte(req.body)
    if (!v.ok) return invalido(res, v.errores)
    const nuevo = db.crearReporte(v.valor)
    if (nuevo) eventos.emitir('reporte', { ...v.valor, estado: 'sin-verificar' })
    res.status(nuevo ? 201 : 200).json(v.valor)
  })

  app.get('/api/mapas/cerca', async (req, res) => {
    const lat = Number(req.query.lat)
    const lng = Number(req.query.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return invalido(res, ['lat y lng inválidos.'])
    try {
      res.json({ lugares: await lugaresCerca(lat, lng, 3000, red), fuente: 'OpenStreetMap', consultado: new Date().toISOString() })
    } catch (error) {
      console.warn('cerca:', error.message)
      res.status(502).json({ error: 'OpenStreetMap no respondió. Se muestran solo los puntos guardados.', lugares: [] })
    }
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))

  // En producción el mismo proceso sirve la web ya compilada.
  if (estaticos && existsSync(estaticos)) {
    app.use(express.static(estaticos))
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile('index.html', { root: estaticos }))
  }

  app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') return invalido(res, ['JSON mal formado.'])
    console.error(error)
    res.status(500).json({ error: 'Error interno.' })
  })

  return { app, eventos }
}
