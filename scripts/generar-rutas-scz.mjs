// Genera src/data/rutasSantaCruz.json: rutas DE EJEMPLO de camiones recolectores en Santa Cruz de la Sierra.
// Las rutas, días, horarios y contenedores son inventados para la demo (no son de EMACRUZ). Los recorridos sí
// siguen calles reales: se trazan con el servicio público OSRM sobre datos de OpenStreetMap.
// Uso: node scripts/generar-rutas-scz.mjs
import { writeFileSync } from 'node:fs'
import { largoOrden, ordenar } from '../src/lib/orden.js'

const OSRM = 'https://router.project-osrm.org'
const PLAZA = [-17.7833, -63.1821] // [lat, lng]
const KM_LAT = 1 / 110.6
const KM_LNG = 1 / 106.0 // a esta latitud

// Punto a `km` de la plaza en el rumbo `grados` (0 = norte, 90 = este).
const punto = (km, grados) => {
  const r = (grados * Math.PI) / 180
  return [PLAZA[0] + Math.cos(r) * km * KM_LAT, PLAZA[1] + Math.sin(r) * km * KM_LNG]
}

// Cada ruta recorre un sector entre dos radios (km) y dos rumbos, en zigzag.
const RUTAS = [
  { id: 'SCZ-01', nombre: 'Casco Viejo', sector: [0.25, 1.0, 0, 360], vehiculo: 'Compactador', modalidad: 'puerta', dias: [0, 1, 2, 3, 4, 5, 6], inicio: '20:00', fin: '23:30', color: '#7c3aed' },
  { id: 'SCZ-02', nombre: '1.er a 2.º anillo · norte', sector: [1.25, 2.0, -80, 80], vehiculo: 'Compactador', modalidad: 'puerta', dias: [1, 2, 3, 4, 5, 6], inicio: '19:00', fin: '22:30', color: '#2563eb' },
  { id: 'SCZ-03', nombre: '1.er a 2.º anillo · sur', sector: [1.25, 2.0, 100, 260], vehiculo: 'Compactador', modalidad: 'puerta', dias: [1, 2, 3, 4, 5, 6], inicio: '19:00', fin: '22:30', color: '#0891b2' },
  { id: 'SCZ-04', nombre: '2.º a 4.º anillo · oeste', sector: [2.3, 4.1, 190, 350], vehiculo: 'Compactador', modalidad: 'puerta', dias: [1, 3, 5], inicio: '19:00', fin: '23:00', color: '#db2777' },
  { id: 'SCZ-05', nombre: '2.º a 4.º anillo · este', sector: [2.3, 4.1, 10, 170], vehiculo: 'Compactador', modalidad: 'puerta', dias: [2, 4, 6], inicio: '19:00', fin: '23:00', color: '#ea580c' },
  { id: 'SCZ-06', nombre: 'Fuera del 4.º anillo · norte', sector: [4.5, 6.5, -60, 60], vehiculo: 'Compactador', modalidad: 'puerta', dias: [1, 3, 5], inicio: '07:00', fin: '15:00', color: '#16a34a' },
  { id: 'SCZ-07', nombre: 'Fuera del 4.º anillo · sur', sector: [4.5, 6.5, 120, 240], vehiculo: 'Compactador', modalidad: 'puerta', dias: [2, 4, 6], inicio: '07:00', fin: '15:00', color: '#ca8a04' },
  { id: 'SCZ-08', nombre: 'Contenedores comunitarios · este', sector: [4.6, 7.0, 70, 115], vehiculo: 'Volqueta roll on / roll off', modalidad: 'contenedores', dias: [1, 4], inicio: '08:00', fin: '12:00', color: '#475569', contenedores: true },
]

function waypoints([r1, r2, a1, a2], n = 9) {
  const vuelta = a2 - a1 >= 360
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const radio = i % 2 === 0 ? r1 + (r2 - r1) * 0.2 : r2 - (r2 - r1) * 0.15
    return punto(radio, a1 + (vuelta ? (360 * i) / n : (a2 - a1) * t))
  })
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
async function pedir(ruta) {
  for (let intento = 0; intento < 5; intento++) {
    await espera(1300 * (intento + 1))
    try {
      const r = await fetch(OSRM + ruta, { headers: { 'User-Agent': 'ciclo-hackathon-demo' }, signal: AbortSignal.timeout(30000) })
      if (r.ok) return r.json()
    } catch { /* reintenta */ }
  }
  throw new Error(`OSRM no respondió: ${ruta.slice(0, 80)}`)
}
const lonlat = (p) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`

const salida = []
for (const def of RUTAS) {
  const puntos = waypoints(def.sector)
  const tabla = await pedir(`/table/v1/driving/${puntos.map(lonlat).join(';')}?annotations=distance`)
  const orden = def.sector[3] - def.sector[2] >= 360 ? ordenar(tabla.distances) : puntos.map((_, i) => i)
  const camino = orden.map((i) => lonlat(puntos[i])).join(';')
  const r = await pedir(`/route/v1/driving/${camino}?overview=full&geometries=geojson`)
  const ruta = r.routes[0]
  const paradas = r.waypoints.map((w) => ({ lngLat: w.location, calle: w.name || 'Calle sin nombre' }))
  salida.push({
    id: def.id,
    nombre: def.nombre,
    vehiculo: def.vehiculo,
    modalidad: def.modalidad,
    dias: def.dias,
    inicio: def.inicio,
    fin: def.fin,
    color: def.color,
    km: +(ruta.distance / 1000).toFixed(2),
    linea: ruta.geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]),
    // En la ruta de contenedores, los puntos de paso son los contenedores comunitarios (de ejemplo).
    contenedores: def.contenedores ? paradas.map((p, i) => ({ id: `${def.id}-C${i + 1}`, nombre: `Contenedor comunitario ${i + 1}`, ...p })) : [],
  })
  console.log(def.id, def.nombre, salida.at(-1).km, 'km', largoOrden(tabla.distances, orden) / 1000)
}
const archivo = { aviso: 'Rutas, días, horarios y contenedores DE EJEMPLO para la demo. Recorridos trazados con OSRM sobre OpenStreetMap.', generado: new Date().toISOString().slice(0, 10), rutas: salida }
writeFileSync(new URL('../src/data/rutasSantaCruz.json', import.meta.url), JSON.stringify(archivo))
