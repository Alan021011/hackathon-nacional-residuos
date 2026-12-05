import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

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

  const sql = {
    listarSolicitudes: db.prepare('SELECT * FROM solicitudes ORDER BY creada DESC'),
    obtenerSolicitud: db.prepare('SELECT * FROM solicitudes WHERE id = ?'),
    // INSERT OR IGNORE: si el celular reintenta el mismo pedido al volver la señal, no se duplica.
    crearSolicitud: db.prepare(`INSERT OR IGNORE INTO solicitudes
      (id, recolector_id, recolector, material, kg, zona, ia, estado, creada, actualizada)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?)`),
    // Solo cambia si sigue pendiente: dos recolectores no pueden aceptar el mismo pedido.
    responder: db.prepare(`UPDATE solicitudes SET estado = ?, actualizada = ?
      WHERE id = ? AND estado = 'pendiente'`),
    listarPuntos: db.prepare('SELECT datos FROM puntos ORDER BY creado'),
    crearPunto: db.prepare('INSERT OR IGNORE INTO puntos (id, datos, creado) VALUES (?, ?, ?)'),
    listarRevisiones: db.prepare('SELECT * FROM revisiones ORDER BY creada'),
    crearRevision: db.prepare(`INSERT OR IGNORE INTO revisiones
      (id, sugerida, confianza, confirmada, creada) VALUES (?, ?, ?, ?, ?)`),
  }

  return {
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
