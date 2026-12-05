// Genera src/data/rutasZonas.json con recorridos sobre calles (servicio público OSRM, datos OpenStreetMap).
// Las paradas son de ejemplo. El orden "optimizado" usa vecino más cercano + 2-opt (sin IA).
import { readFileSync, writeFileSync } from 'node:fs'
import { MUNICIPIOS, ZONAS } from '../src/data/zonas.js'
import { largoOrden, ordenar } from '../src/lib/orden.js'

const OSRM = 'https://router.project-osrm.org'
// Posiciones de las paradas alrededor del centro de la zona, en el orden de la lista original.
const PARADAS = [
  [0.008, -0.009], [-0.007, 0.008], [0.007, 0.009], [-0.008, -0.008],
  [0.001, 0.012], [0.01, 0.001], [-0.001, -0.012], [-0.01, 0.002],
]

const limites = JSON.parse(readFileSync(new URL('../public/geo/municipios.geojson', import.meta.url), 'utf8'))
function dentro([lat, lng], anillo) {
  let si = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x1, y1] = anillo[i]
    const [x2, y2] = anillo[j]
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) si = !si
  }
  return si
}

// Busca, lo más cerca posible de la posición prevista, un lugar donde las 8 paradas caigan dentro del municipio.
function ubicar(m, [dLat, dLng]) {
  const feature = limites.features.find((f) => f.properties.nombre_dep === 'Cochabamba' && f.properties.nombre_mun === m.id)
  const anillo = feature.geometry.coordinates[0]
  let mejor = null
  for (const escala of [1, 0.85, 0.7, 0.55, 0.45]) {
    for (let i = -14; i <= 14; i++) {
      for (let j = -14; j <= 14; j++) {
        const costo = Math.hypot(i, j) * 0.002 + (1 - escala) * 0.04
        if (mejor && costo >= mejor.costo) continue
        const centro = [m.centro[0] + dLat + i * 0.002, m.centro[1] + dLng + j * 0.002]
        const paradas = PARADAS.map(([a, b]) => [centro[0] + a * escala, centro[1] + b * escala])
        if (paradas.every((p) => dentro(p, anillo))) mejor = { costo, paradas }
      }
    }
  }
  if (!mejor) throw new Error(`No hay lugar para las paradas en ${m.id}`)
  return mejor.paradas
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
async function pedir(ruta) {
  for (let intento = 0; intento < 4; intento++) {
    await espera(1200 * (intento + 1))
    const r = await fetch(OSRM + ruta, { headers: { 'User-Agent': 'generador-de-rutas-demo' } })
    if (r.ok) return r.json()
  }
  throw new Error(`OSRM no respondió: ${ruta}`)
}
const lonlat = (p) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`

const salida = []
for (const m of MUNICIPIOS) {
  for (const zonaId of m.zonas) {
    // El índice 0 es el punto de salida y llegada (base del municipio).
    const puntos = [m.centro, ...ubicar(m, m.ajuste?.[zonaId] ?? ZONAS[zonaId].corrimiento)]
    const tabla = await pedir(`/table/v1/driving/${puntos.map(lonlat).join(';')}?annotations=distance`)
    const original = puntos.map((_, i) => i)
    const mejor = ordenar(tabla.distances)
    const orden = largoOrden(tabla.distances, mejor) < largoOrden(tabla.distances, original) ? mejor : original
    const recorrido = async (o) => {
      const camino = [...o, 0].map((i) => lonlat(puntos[i])).join(';')
      const r = await pedir(`/route/v1/driving/${camino}?overview=full&geometries=geojson`)
      return { ruta: r.routes[0], puntos: r.waypoints }
    }
    const lista = await recorrido(original)
    const optima = await recorrido(orden)
    salida.push({
      id: `${m.id}-${zonaId}`,
      municipio: m.id,
      zona: zonaId,
      km: +(optima.ruta.distance / 1000).toFixed(2),
      kmLista: +(lista.ruta.distance / 1000).toFixed(2),
      base: optima.puntos[0].location,
      paradas: optima.puntos.slice(1, -1).map((w) => ({ lngLat: w.location, calle: w.name || 'Calle sin nombre' })),
      linea: optima.ruta.geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]),
    })
    console.log(m.id, zonaId, salida.at(-1).km, 'km | orden de lista', salida.at(-1).kmLista, 'km')
  }
}
writeFileSync(new URL('../src/data/rutasZonas.json', import.meta.url), JSON.stringify(salida))
