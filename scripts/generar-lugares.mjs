// Genera src/data/lugaresOsm.json con lugares de reciclaje publicados en OpenStreetMap (Overpass API).
// Uso: node scripts/generar-lugares.mjs            (consulta en línea)
//      node scripts/generar-lugares.mjs datos.json (usa una respuesta ya descargada)
// No se guardan teléfonos ni otros datos de contacto.
import { readFileSync, writeFileSync } from 'node:fs'

const CONSULTA = `[out:json][timeout:40];
(nwr["amenity"="recycling"](-17.55,-66.35,-17.30,-65.95);
 nwr["shop"="scrap_yard"](-17.55,-66.35,-17.30,-65.95);
 nwr["industrial"="scrap_yard"](-17.55,-66.35,-17.30,-65.95);
 nwr["name"~"[Rr]ecicl|[Cc]hatarr"](-17.55,-66.35,-17.30,-65.95););
out center tags;`

async function descargar() {
  for (const servidor of ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems']) {
    try {
      const r = await fetch(`${servidor}/api/interpreter`, {
        method: 'POST',
        body: `data=${encodeURIComponent(CONSULTA)}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'mapa-reciclaje-demo' },
        signal: AbortSignal.timeout(60000),
      })
      if (r.ok) return (await r.json()).elements
    } catch (error) {
      console.log(servidor, error.message)
    }
  }
  throw new Error('Ningún servidor de Overpass respondió')
}

const MATERIAL = [
  ['Plástico', ['plastic', 'plastic_bottles', 'plastic_packaging']],
  ['Cartón', ['cardboard']],
  ['Papel', ['paper']],
  ['Vidrio', ['glass', 'glass_bottles']],
  ['Metal', ['cans', 'scrap_metal', 'metal']],
  ['Orgánico', ['organic', 'green_waste']],
]

function clasificar(t) {
  const nombre = t.name ?? ''
  if (/planta|composter/i.test(nombre) || t.amenity === 'waste_transfer_station') return 'planta'
  if (t.recycling_type === 'container') return 'caja'
  if (t.recycling_type === 'centre' || /recicl|chatarr|acopio/i.test(nombre)) return 'tienda'
  return null
}

const archivo = process.argv[2]
const elementos = archivo ? JSON.parse(readFileSync(archivo, 'utf8')) : await descargar()

const lugares = []
for (const e of elementos) {
  const t = e.tags ?? {}
  const tipo = clasificar(t)
  // Sin nombre no hay cómo reconocer el lugar en la calle.
  if (!tipo || !t.name) continue
  const lngLat = [+(e.lon ?? e.center.lon).toFixed(5), +(e.lat ?? e.center.lat).toFixed(5)]
  const repetido = lugares.some((l) => l.nombre === t.name && Math.hypot(l.lngLat[0] - lngLat[0], l.lngLat[1] - lngLat[1]) < 0.002)
  if (repetido) continue
  lugares.push({
    id: `osm-${e.type[0]}${e.id}`,
    tipo,
    nombre: t.name,
    direccion: t['addr:street'] ?? '',
    horario: t.opening_hours ?? '',
    recibe: MATERIAL.filter(([, claves]) => claves.some((c) => t[`recycling:${c}`] === 'yes')).map(([n]) => n),
    lngLat,
    fuente: 'OpenStreetMap',
  })
}

writeFileSync(new URL('../src/data/lugaresOsm.json', import.meta.url), JSON.stringify(lugares, null, 1))
const cuenta = (tipo) => lugares.filter((l) => l.tipo === tipo).length
console.log(`${lugares.length} lugares: ${cuenta('planta')} plantas, ${cuenta('tienda')} recicladoras, ${cuenta('caja')} contenedores`)
