// Ubicación para CICLO MAPS: abrir enlaces de Google Maps, buscar direcciones y consultar puntos cercanos.
// Todo pasa por el servidor para que el celular no dependa de CORS ni de claves. Las respuestas se guardan
// un rato en memoria para no repetir consultas a servicios gratuitos (Nominatim y Overpass de OpenStreetMap).

const AGENTE = 'ciclo-hackathon-demo/0.1'
const HOSTS_MAPS = /^(maps\.app\.goo\.gl|goo\.gl|(www\.)?google\.[a-z.]+|maps\.google\.[a-z.]+)$/i

// Coordenadas dentro de una URL de Google Maps. Prioriza el lugar marcado (!3d…!4d…) sobre el centro de la vista (@lat,lng).
export function coordenadasDeUrl(texto) {
  const decodificado = decodeURIComponent(texto)
  const patrones = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/]
  for (const p of patrones) {
    const m = decodificado.match(p)
    if (m) return valido(Number(m[1]), Number(m[2]))
  }
  return null
}

// También acepta coordenadas escritas a mano: "-17.784, -63.178".
export function coordenadasDeTexto(texto) {
  const m = texto.trim().match(/^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/)
  return m ? valido(Number(m[1]), Number(m[2])) : null
}

const valido = (lat, lng) => (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null)

export const esEnlaceDeMaps = (texto) => {
  try {
    const u = new URL(texto.trim())
    return u.protocol === 'https:' && HOSTS_MAPS.test(u.hostname)
  } catch {
    return false
  }
}

function crearCache(ms) {
  const datos = new Map()
  return async (clave, calcular) => {
    const guardado = datos.get(clave)
    if (guardado && Date.now() - guardado.cuando < ms) return guardado.valor
    const valor = await calcular()
    datos.set(clave, { valor, cuando: Date.now() })
    if (datos.size > 500) datos.delete(datos.keys().next().value)
    return valor
  }
}

const cacheEnlaces = crearCache(24 * 3600e3)
const cacheBusquedas = crearCache(3600e3)
const cacheCerca = crearCache(3600e3)

// Sigue las redirecciones del enlace corto, solo dentro de dominios de Google Maps.
export function resolverEnlace(url, { buscar = fetch } = {}) {
  return cacheEnlaces(url, async () => {
    let actual = url.trim()
    for (let i = 0; i < 6; i++) {
      const directo = coordenadasDeUrl(actual)
      if (directo) return { ...directo, nombre: nombreDeUrl(actual) }
      if (!esEnlaceDeMaps(actual)) break
      const r = await buscar(actual, { redirect: 'manual', headers: { 'User-Agent': AGENTE }, signal: AbortSignal.timeout(8000) })
      const siguiente = r.headers.get('location')
      if (!siguiente) break
      actual = new URL(siguiente, actual).toString()
    }
    return null
  })
}

function nombreDeUrl(url) {
  const m = decodeURIComponent(url).match(/\/maps\/place\/([^/@]+)/)
  return m ? m[1].replace(/\+/g, ' ') : null
}

// Busca direcciones dentro de Bolivia con Nominatim (OpenStreetMap).
export function buscarDireccion(q, { buscar = fetch } = {}) {
  const consulta = q.trim().slice(0, 120)
  return cacheBusquedas(consulta.toLowerCase(), async () => {
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.search = new URLSearchParams({ q: consulta, format: 'jsonv2', countrycodes: 'bo', limit: '5', 'accept-language': 'es' })
    const r = await buscar(url, { headers: { 'User-Agent': AGENTE }, signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw new Error(`Nominatim respondió ${r.status}`)
    return (await r.json()).map((x) => ({ lat: Number(x.lat), lng: Number(x.lon), nombre: x.display_name }))
  })
}

const SERVIDORES_OVERPASS = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems']

// Lugares de OpenStreetMap a menos de `radio` metros: contenedores, centros de reciclaje y estaciones de transferencia.
// La posición se redondea (~100 m) antes de consultar, para no enviar la ubicación exacta de la persona.
export function lugaresCerca(lat, lng, radio = 3000, { buscar = fetch } = {}) {
  const la = lat.toFixed(3)
  const ln = lng.toFixed(3)
  return cacheCerca(`${la},${ln},${radio}`, async () => {
    const consulta = `[out:json][timeout:20];nwr(around:${radio},${la},${ln})["amenity"~"^(recycling|waste_disposal|waste_transfer_station)$"];out center tags;`
    let ultimoError
    for (const servidor of SERVIDORES_OVERPASS) {
      try {
        const r = await buscar(`${servidor}/api/interpreter`, {
          method: 'POST',
          body: `data=${encodeURIComponent(consulta)}`,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': AGENTE },
          signal: AbortSignal.timeout(25000),
        })
        if (!r.ok) throw new Error(`${servidor} respondió ${r.status}`)
        const json = await r.json()
        return json.elements.map(lugarDeOsm).filter(Boolean)
      } catch (error) {
        ultimoError = error
      }
    }
    throw ultimoError
  })
}

const MATERIALES_OSM = [
  ['plastico', /plastic/],
  ['papel', /paper|cardboard/],
  ['vidrio', /glass/],
  ['metal', /cans|metal|scrap/],
  ['organico', /organic|green_waste|food/],
  ['electronicos', /electrical|electronic|computers|small_appliances/],
  ['pilas', /batteries/],
  ['aceite', /cooking_oil|engine_oil/],
]

export function lugarDeOsm(e) {
  const t = e.tags ?? {}
  const lat = e.lat ?? e.center?.lat
  const lng = e.lon ?? e.center?.lon
  if (lat == null || lng == null) return null
  const reciclables = Object.keys(t).filter((k) => k.startsWith('recycling:') && t[k] === 'yes').join(' ')
  const recibe = MATERIALES_OSM.filter(([, re]) => re.test(reciclables)).map(([m]) => m)
  let tipo = 'reciclaje'
  if (t.amenity === 'waste_disposal' || t.amenity === 'waste_transfer_station') tipo = 'contenedor'
  else if (t.recycling_type === 'container') tipo = 'contenedor'
  return {
    id: `osm-${e.type}-${e.id}`,
    tipo,
    nombre: t.name || (tipo === 'contenedor' ? 'Contenedor de basura' : 'Punto de reciclaje'),
    lat,
    lng,
    recibe: tipo === 'contenedor' && !recibe.length ? ['basura'] : recibe,
    horario: t.opening_hours ?? null,
    operador: t.operator ?? null,
    fuente: 'OpenStreetMap',
    verificacion: 'comunitario',
  }
}
