// Matemática del movimiento de los camiones 3D: sin three.js ni mapa, para poder probarla sola.
import { posicion } from '../lib/recorrido.js'

const METROS_POR_GRADO = 111320

// Rumbo de a hacia b en radianes: 0 = norte, π/2 = este (sentido horario, como una brújula).
export function rumbo(a, b) {
  const dx = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)
  const dy = b[1] - a[1]
  return Math.atan2(dx, dy)
}

// Diferencia más corta entre dos ángulos, en (-π, π]: girar 350° a la derecha es girar 10° a la izquierda.
export function diferencia(desde, hasta) {
  let d = (hasta - desde) % (2 * Math.PI)
  if (d > Math.PI) d -= 2 * Math.PI
  if (d <= -Math.PI) d += 2 * Math.PI
  return d
}

// Acerca un valor a su objetivo de forma suave e independiente de los cuadros por segundo.
export const suavizar = (actual, objetivo, rapidez, dt) => actual + (objetivo - actual) * (1 - Math.exp(-rapidez * dt))

export const limitar = (v, min, max) => Math.min(Math.max(v, min), max)

// Avance de la ruta (0..1) que equivale a recorrer cierta cantidad de metros.
export const avanceDeMetros = (ruta, metros) => metros / METROS_POR_GRADO / (ruta.total || 1)

// Distancia aproximada en metros entre dos puntos [lng, lat].
export function metros(a, b) {
  const dx = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)
  return Math.hypot(dx, b[1] - a[1]) * METROS_POR_GRADO
}

// Punto de la ruta y hacia dónde apunta la calle ahí, mirando unos metros adelante.
export function puntoYRumbo(ruta, avance, mirar = 25) {
  const paso = avanceDeMetros(ruta, mirar)
  const aqui = posicion(ruta, avance).lngLat
  const adelante = avance + paso <= 1 ? posicion(ruta, avance + paso).lngLat : null
  const atras = adelante ? aqui : posicion(ruta, Math.max(0, avance - paso)).lngLat
  return { lngLat: aqui, rumbo: rumbo(atras, adelante ?? aqui) }
}

// Interpola el avance entre dos actualizaciones de la simulación (llegan cada ~250 ms).
// Si el avance retrocede mucho, el camión volvió a empezar la vuelta: salta sin cruzar la ciudad.
export function interpolarAvance({ desde, hasta, inicio, duracion }, ahora) {
  if (hasta < desde - 0.5) return hasta
  const k = limitar((ahora - inicio) / (duracion || 1), 0, 1)
  return desde + (hasta - desde) * k
}

// Metros por píxel de pantalla en MapLibre (cuadros de 512 px).
export const metrosPorPixel = (latitud, zoom) => (40075016.686 * Math.cos((latitud * Math.PI) / 180)) / (512 * 2 ** zoom)
