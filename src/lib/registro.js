// Registro de objetos que entran: decide cuándo un objeto es nuevo y cuándo es el mismo de antes.
import { solape } from './reglasLote.js'

export const VISTAS_PARA_REGISTRAR = 2 // visto en 2 análisis seguidos: evita falsos positivos de un solo cuadro
export const OLVIDAR_MS = 4000 // un objeto que no se ve por este tiempo, al volver cuenta como nuevo
export const MAXIMO_REGISTROS = 30

const BOTELLAS = ['botella', 'pet', 'vidrio']
const familia = (id) => (BOTELLAS.includes(id) ? 'botella' : id)

const centro = (c) => [(c.xmin + c.xmax) / 2, (c.ymin + c.ymax) / 2]

// Mismo objeto: misma familia y recuadros que se solapan o están cerca (un objeto en movimiento).
function esElMismo(a, b) {
  if (familia(a.id) !== familia(b.id)) return false
  if (solape(a.caja, b.caja) >= 0.15) return true
  const [ax, ay] = centro(a.caja)
  const [bx, by] = centro(b.caja)
  return Math.hypot(ax - bx, ay - by) < 0.2
}

let contador = 0
const nuevaClave = () => `o${Date.now().toString(36)}${(contador++).toString(36)}`

/**
 * Sigue los objetos de un análisis al siguiente.
 * Devuelve { activos, nuevos, cambiados }:
 *  - nuevos: detecciones recién confirmadas (hay que registrarlas), con su `clave`.
 *  - cambiados: objetos ya registrados que el modelo precisó (p. ej. botella → botella de plástico).
 */
export function seguir(activos, detecciones, ahora) {
  const libres = activos.filter((a) => ahora - a.hora <= OLVIDAR_MS)
  const usados = new Set()
  const nuevos = []
  const cambiados = []
  const siguientes = []

  for (const d of detecciones) {
    const i = libres.findIndex((a, k) => !usados.has(k) && esElMismo(a, d))
    if (i === -1) {
      siguientes.push({ id: d.id, caja: d.caja, hora: ahora, vistas: 1, clave: null })
      continue
    }
    usados.add(i)
    const previo = libres[i]
    const vistas = previo.vistas + 1
    let clave = previo.clave
    if (!clave && vistas >= VISTAS_PARA_REGISTRAR) {
      clave = nuevaClave()
      nuevos.push({ ...d, clave })
    } else if (clave && previo.id !== d.id) {
      cambiados.push({ ...d, clave })
    }
    siguientes.push({ id: d.id, caja: d.caja, hora: ahora, vistas, clave })
  }

  // Los que no se vieron en este análisis se conservan un rato por si reaparecen.
  libres.forEach((a, k) => { if (!usados.has(k)) siguientes.push(a) })
  return { activos: siguientes, nuevos, cambiados }
}

// Agrega al principio y limita la cantidad.
export function agregar(registro, entradas) {
  return [...entradas, ...registro].slice(0, MAXIMO_REGISTROS)
}
