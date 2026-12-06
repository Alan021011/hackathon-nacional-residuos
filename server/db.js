import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { debeAlertar, estado, nivel } from './contenedores.js'

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS solicitudes (
    id TEXT PRIMARY KEY,
    recolector_id TEXT NOT NULL,
    recolector TEXT NOT NULL,
    material TEXT NOT NULL,
    kg REAL NOT NULL,
    zona TEXT NOT NULL,
    ia TEXT,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    creada TEXT NOT NULL,
    actualizada TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS puntos (
    id TEXT PRIMARY KEY,
    datos TEXT NOT NULL,
    creado TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS revisiones (
    id TEXT PRIMARY KEY,
    sugerida TEXT NOT NULL,
    confianza REAL NOT NULL,
    confirmada TEXT NOT NULL,
    creada TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS contenedores (
    id TEXT PRIMARY KEY,
    config TEXT NOT NULL,
    peso REAL NOT NULL DEFAULT 0,
    actualizado TEXT
  );
  CREATE TABLE IF NOT EXISTS depositos (
    id TEXT PRIMARY KEY,
    contenedor TEXT NOT NULL REFERENCES contenedores(id),
    kg REAL NOT NULL,
    fuente TEXT NOT NULL,
    creado TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS alertas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contenedor TEXT NOT NULL REFERENCES contenedores(id),
    peso REAL NOT NULL,
    creada TEXT NOT NULL,
    atendida TEXT
  );
  CREATE TABLE IF NOT EXISTS recojos (
    id TEXT PRIMARY KEY,
    contenedor TEXT NOT NULL REFERENCES contenedores(id),
    kg REAL NOT NULL,
    creado TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reportes (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    nota TEXT,
    estado TEXT NOT NULL DEFAULT 'sin-verificar',
    creado TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS entregas (
    id TEXT PRIMARY KEY,
    kg_recibido REAL NOT NULL,
    kg_rechazado REAL NOT NULL,
    creada TEXT NOT NULL
  );
`

const aSolicitud = (f) => ({
  id: f.id,
  recolectorId: f.recolector_id,
  recolector: f.recolector,
  material: f.material,
  kg: f.kg,
  zona: f.zona,
  ia: f.ia ? JSON.parse(f.ia) : null,
  estado: f.estado,
  creada: f.creada,
  actualizada: f.actualizada,
})

// Acceso a datos. Es lo único que conoce SQL: cambiar de base (por ejemplo, Postgres) solo toca este archivo.
export function abrirBase(ruta = ':memory:') {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true })
  const db = new DatabaseSync(ruta)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec(ESQUEMA)
  // Columnas agregadas después: en una base vieja se crean; en una nueva ya existen y se ignora el error.
  for (const columna of ['estimado REAL', 'revision TEXT', 'entrega TEXT REFERENCES entregas(id)']) {
    try { db.exec(`ALTER TABLE recojos ADD COLUMN ${columna}`) } catch { /* ya existe */ }
  }

  const sql = {
    listarSolicitudes: db.prepare('SELECT * FROM solicitudes ORDER BY creada DESC'),
    obtenerSolicitud: db.prepare('SELECT * FROM solicitudes WHERE id = ?'),
    // INSERT OR IGNORE: si el celular reintenta el mismo pedido al volver la señal, no se duplica.
    crearSolicitud: db.prepare(`INSERT OR IGNORE INTO solicitudes
      (id, recolector_id, recolector, material, kg, zona, ia, estado, creada, actualizada)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?)`),
    sembrarContenedor: db.prepare('INSERT OR IGNORE INTO contenedores (id, config) VALUES (?, ?)'),
    listarContenedores: db.prepare('SELECT * FROM contenedores ORDER BY id'),
    obtenerContenedor: db.prepare('SELECT * FROM contenedores WHERE id = ?'),
    alertaAbierta: db.prepare('SELECT * FROM alertas WHERE contenedor = ? AND atendida IS NULL'),
    crearDeposito: db.prepare('INSERT OR IGNORE INTO depositos (id, contenedor, kg, fuente, creado) VALUES (?, ?, ?, ?, ?)'),
    sumarPeso: db.prepare('UPDATE contenedores SET peso = peso + ?, actualizado = ? WHERE id = ?'),
    crearAlerta: db.prepare('INSERT INTO alertas (contenedor, peso, creada) VALUES (?, ?, ?)'),
    crearRecojo: db.prepare(`INSERT OR IGNORE INTO recojos (id, contenedor, kg, estimado, revision, creado)
      VALUES (?, ?, ?, ?, ?, ?)`),
    listarRecojos: db.prepare('SELECT * FROM recojos ORDER BY creado DESC LIMIT 50'),
    cargaSinEntregar: db.prepare('SELECT COALESCE(SUM(kg), 0) AS kg, COUNT(*) AS n FROM recojos WHERE entrega IS NULL'),
    crearEntrega: db.prepare('INSERT OR IGNORE INTO entregas (id, kg_recibido, kg_rechazado, creada) VALUES (?, ?, ?, ?)'),
    asignarEntrega: db.prepare('UPDATE recojos SET entrega = ? WHERE entrega IS NULL'),
    listarEntregas: db.prepare('SELECT * FROM entregas ORDER BY creada DESC LIMIT 30'),
    crearReporte: db.prepare('INSERT OR IGNORE INTO reportes (id, tipo, lat, lng, nota, creado) VALUES (?, ?, ?, ?, ?, ?)'),
    listarReportes: db.prepare("SELECT * FROM reportes WHERE creado >= datetime('now', '-30 days') ORDER BY creado DESC LIMIT 200"),
    vaciar: db.prepare('UPDATE contenedores SET peso = 0, actualizado = ? WHERE id = ?'),
    cerrarAlertas: db.prepare('UPDATE alertas SET atendida = ? WHERE contenedor = ? AND atendida IS NULL'),
    listarAlertas: db.prepare('SELECT * FROM alertas ORDER BY id DESC LIMIT 30'),
    totales: db.prepare(`SELECT
      (SELECT COALESCE(SUM(kg), 0) FROM depositos) AS depositadoKg,
      (SELECT COUNT(*) FROM depositos) AS depositos,
      (SELECT COALESCE(SUM(kg), 0) FROM recojos) AS recogidoKg,
      (SELECT COUNT(*) FROM recojos) AS recojos,
      (SELECT COALESCE(SUM(kg_recibido), 0) FROM entregas) AS recibidoKg,
      (SELECT COALESCE(SUM(kg_rechazado), 0) FROM entregas) AS rechazadoKg,
      (SELECT COUNT(*) FROM entregas) AS entregas`),
    // Solo cambia si sigue pendiente: dos recolectores no pueden aceptar el mismo pedido.
    responder: db.prepare(`UPDATE solicitudes SET estado = ?, actualizada = ?
      WHERE id = ? AND estado = 'pendiente'`),
    listarPuntos: db.prepare('SELECT datos FROM puntos ORDER BY creado'),
    crearPunto: db.prepare('INSERT OR IGNORE INTO puntos (id, datos, creado) VALUES (?, ?, ?)'),
    listarRevisiones: db.prepare('SELECT * FROM revisiones ORDER BY creada'),
    crearRevision: db.prepare(`INSERT OR IGNORE INTO revisiones
      (id, sugerida, confianza, confirmada, creada) VALUES (?, ?, ?, ?, ?)`),
  }

  const aAlerta = (f) => ({ id: f.id, contenedor: f.contenedor, peso: f.peso, creada: f.creada, atendida: f.atendida })
  function aContenedor(f) {
    const c = JSON.parse(f.config)
    const abierta = sql.alertaAbierta.get(f.id)
    return {
      ...c,
      peso: f.peso,
      nivel: nivel(f.peso, c.capacidadKg),
      estado: estado(f.peso, c.capacidadKg, c.umbral),
      actualizado: f.actualizado,
      alerta: abierta ? aAlerta(abierta) : null,
    }
  }
  // Varias escrituras que deben pasar juntas o no pasar.
  function enTransaccion(fn) {
    db.exec('BEGIN')
    try {
      const r = fn()
      db.exec('COMMIT')
      return r
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  return {
    // Deja la demo de CICLO en cero: contenedores vacíos, sin depósitos, alertas, recojos, entregas ni reportes.
    // No toca las solicitudes, puntos ni revisiones del resto de la app.
    reiniciarDemo() {
      return enTransaccion(() => {
        for (const t of ['recojos', 'entregas', 'alertas', 'depositos', 'reportes']) db.exec(`DELETE FROM ${t}`)
        db.exec('UPDATE contenedores SET peso = 0, actualizado = NULL')
      })
    },
    sembrarContenedores(lista) {
      for (const c of lista) sql.sembrarContenedor.run(c.id, JSON.stringify(c))
    },
    listarContenedores: () => sql.listarContenedores.all().map(aContenedor),
    obtenerContenedor(id) {
      const f = sql.obtenerContenedor.get(id)
      return f ? aContenedor(f) : null
    },
    listarAlertas: () => sql.listarAlertas.all().map(aAlerta),
    totales: () => ({ ...sql.totales.get() }),
    listarRecojos: () =>
      sql.listarRecojos.all().map((f) => ({
        id: f.id, contenedor: f.contenedor, kg: f.kg, estimado: f.estimado, creado: f.creado, entrega: f.entrega,
        revision: f.revision ? JSON.parse(f.revision) : null,
      })),
    cargaSinEntregar: () => ({ ...sql.cargaSinEntregar.get() }),
    // Reportes de vecinos (contenedor lleno, basural). Quedan "sin verificar" hasta que alguien los revise.
    crearReporte({ id, tipo, lat, lng, nota }) {
      return sql.crearReporte.run(id, tipo, lat, lng, nota, new Date().toISOString()).changes === 1
    },
    listarReportes: () => sql.listarReportes.all().map((f) => ({ ...f })),
    listarEntregas: () =>
      sql.listarEntregas.all().map((f) => ({ id: f.id, kgRecibido: f.kg_recibido, kgRechazado: f.kg_rechazado, creada: f.creada })),
    // El centro pesa lo que llegó: toda la carga sin entregar queda asociada a esta entrega.
    registrarEntrega({ id, kgRecibido, kgRechazado }) {
      return enTransaccion(() => {
        if (sql.crearEntrega.run(id, kgRecibido, kgRechazado, new Date().toISOString()).changes === 0) return { nuevo: false }
        const r = sql.asignarEntrega.run(id)
        return { nuevo: true, recojos: r.changes }
      })
    },
    // Un depósito suma peso; si el contenedor cruza su umbral y no tenía alerta, se abre una (pedido de recojo).
    // El id lo pone quien envía: si la misma lectura llega dos veces, se cuenta una sola.
    registrarDeposito({ id, contenedor, kg, fuente }) {
      return enTransaccion(() => {
        const ahora = new Date().toISOString()
        if (sql.crearDeposito.run(id, contenedor, kg, fuente, ahora).changes === 0) {
          return { nuevo: false, alerta: null, contenedor: this.obtenerContenedor(contenedor) }
        }
        sql.sumarPeso.run(kg, ahora, contenedor)
        const c = this.obtenerContenedor(contenedor)
        let alerta = null
        if (debeAlertar({ pesoKg: c.peso, capacidadKg: c.capacidadKg, umbral: c.umbral, alertaAbierta: !!c.alerta })) {
          sql.crearAlerta.run(contenedor, c.peso, ahora)
          alerta = aAlerta(sql.alertaAbierta.get(contenedor))
        }
        return { nuevo: true, alerta, contenedor: this.obtenerContenedor(contenedor) }
      })
    },
    // El operador recoge: se registra lo retirado, el contenedor vuelve a cero y se cierra la alerta.
    registrarRecojo({ id, contenedor, kg = null, revision = null }) {
      return enTransaccion(() => {
        const ahora = new Date().toISOString()
        const antes = this.obtenerContenedor(contenedor)
        // kg: lo que el operador pesó al retirar. Si no lo anotó, se usa lo que marcaba el contenedor.
        const retirado = kg ?? antes.peso
        const fila = sql.crearRecojo.run(id, contenedor, retirado, antes.peso, revision ? JSON.stringify(revision) : null, ahora)
        if (fila.changes === 0) {
          return { nuevo: false, kg: 0, contenedor: antes }
        }
        sql.vaciar.run(ahora, contenedor)
        sql.cerrarAlertas.run(ahora, contenedor)
        return { nuevo: true, kg: retirado, contenedor: this.obtenerContenedor(contenedor) }
      })
    },
    listarSolicitudes: () => sql.listarSolicitudes.all().map(aSolicitud),
    obtenerSolicitud(id) {
      const fila = sql.obtenerSolicitud.get(id)
      return fila ? aSolicitud(fila) : null
    },
    crearSolicitud(s) {
      const ahora = new Date().toISOString()
      const r = sql.crearSolicitud.run(
        s.id, s.recolectorId, s.recolector, s.material, s.kg, s.zona,
        s.ia ? JSON.stringify(s.ia) : null, ahora, ahora,
      )
      return { creada: r.changes === 1, solicitud: this.obtenerSolicitud(s.id) }
    },
    responder(id, estado) {
      const r = sql.responder.run(estado, new Date().toISOString(), id)
      return { cambiada: r.changes === 1, solicitud: this.obtenerSolicitud(id) }
    },
    listarPuntos: () => sql.listarPuntos.all().map((f) => JSON.parse(f.datos)),
    crearPunto(p) {
      const r = sql.crearPunto.run(p.id, JSON.stringify(p), new Date().toISOString())
      return r.changes === 1
    },
    listarRevisiones: () =>
      sql.listarRevisiones.all().map(({ id, sugerida, confianza, confirmada, creada }) => ({
        id, sugerida, confianza, confirmada, creada,
      })),
    crearRevision(v) {
      const r = sql.crearRevision.run(v.id, v.sugerida, v.confianza, v.confirmada, new Date().toISOString())
      return r.changes === 1
    },
    cerrar: () => db.close(),
  }
}
