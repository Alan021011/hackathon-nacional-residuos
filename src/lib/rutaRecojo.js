// Ruta del operador: sale del centro de compostaje, pasa por los contenedores que pidieron recojo y vuelve.
// Orden con vecino más cercano + 2-opt (algoritmo clásico, sin IA). Distancias en línea recta × un factor de calles:
// es una estimación, no un trazado por calles.
import { ordenar } from './orden.js'

export const FACTOR_CALLES = 1.3 // supuesto: en ciudad se recorre ~30% más que en línea recta
export const CAPACIDAD_CAMION_KG = 500 // supuesto para la demo

const RADIO_TIERRA_KM = 6371
export function km(a, b) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(h)) * FACTOR_CALLES
}

// paradas: contenedores con { id, lat, lng, peso }. Devuelve el orden, los km y la comparación con ir y volver por cada uno.
export function planificar(centro, paradas, capacidadKg = CAPACIDAD_CAMION_KG) {
  // Si no entran todos, primero los más llenos (los demás quedan para el siguiente viaje).
  const porPrioridad = [...paradas].sort((a, b) => (b.nivel ?? 0) - (a.nivel ?? 0))
  const elegidas = []
  const esperan = []
  let carga = 0
  for (const p of porPrioridad) {
    if (carga + p.peso <= capacidadKg || elegidas.length === 0) {
      elegidas.push(p)
      carga += p.peso
    } else esperan.push(p)
  }
  if (!elegidas.length) return { paradas: [], esperan, km: 0, kmUnoPorUno: 0, kgEstimados: 0 }

  const puntos = [centro, ...elegidas]
  const matriz = puntos.map((a) => puntos.map((b) => km(a, b)))
  const orden = ordenar(matriz)
  const recorrido = orden.slice(1).map((i) => puntos[i])
  const kmRuta = [centro, ...recorrido, centro].reduce((s, p, i, l) => (i ? s + km(l[i - 1], p) : 0), 0)
  // Sin agrupar: un viaje de ida y vuelta desde el centro por cada contenedor que pide recojo.
  const kmUnoPorUno = elegidas.reduce((s, p) => s + 2 * km(centro, p), 0)
  return { paradas: recorrido, esperan, km: kmRuta, kmUnoPorUno, kgEstimados: carga }
}
