// Trazado por calles de una ruta de recojo ya ordenada. Usa el servidor público de OSRM (OpenStreetMap);
// si no responde, devuelve líneas rectas entre paradas y lo dice, para que la demo no se caiga sin internet.

const OSRM = 'https://router.project-osrm.org/route/v1/driving/'
const AGENTE = 'ciclo-hackathon-demo/0.1'
const MAX_PUNTOS = 25
const cache = new Map()

// puntos: [{ lat, lng }, ...] en el orden en que el camión los visita.
export function validarPuntos(puntos) {
  if (!Array.isArray(puntos) || puntos.length < 2 || puntos.length > MAX_PUNTOS) return null
  const limpios = puntos.map((p) => ({ lat: Number(p?.lat), lng: Number(p?.lng) }))
  const ok = limpios.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)
  return ok ? limpios : null
}

const recta = (puntos) => ({ linea: puntos.map((p) => [p.lat, p.lng]), fuente: 'recta', km: null, minutos: null })

export async function trazarRuta(puntos, { buscar = fetch } = {}) {
  const clave = puntos.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';')
  if (cache.has(clave)) return cache.get(clave)
  try {
    const r = await buscar(`${OSRM}${clave}?overview=full&geometries=geojson`, {
      headers: { 'User-Agent': AGENTE },
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return recta(puntos)
    const datos = await r.json()
    const ruta = datos.routes?.[0]
    if (datos.code !== 'Ok' || !ruta?.geometry?.coordinates?.length) return recta(puntos)
    const resultado = {
      linea: ruta.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      fuente: 'osrm',
      km: Math.round(ruta.distance / 100) / 10,
      minutos: Math.round(ruta.duration / 60),
    }
    cache.set(clave, resultado)
    return resultado
  } catch {
    return recta(puntos)
  }
}
