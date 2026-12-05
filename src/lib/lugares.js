import OSM from '../data/lugaresOsm.json'
import { SITIOS } from '../data/sitios.js'
import { nombreMaterial } from '../data/recolectores.js'

const cerca = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.002

// Lugares ya cargados en la app, más los de OpenStreetMap que no los repitan.
const PROPIOS = SITIOS.filter((s) => s.departamento === 'Cochabamba').map((s) => ({
  id: s.id,
  tipo: s.tipo,
  nombre: s.nombre,
  direccion: s.direccion ?? '',
  horario: s.horario ?? '',
  recibe: s.recibe.map(nombreMaterial),
  lngLat: [s.lng, s.lat],
  fuente: 'Mapas públicos',
}))

export const LUGARES = [...PROPIOS, ...OSM.filter((o) => !PROPIOS.some((p) => cerca(p.lngLat, o.lngLat)))]

export const TIPOS = { planta: 'Planta de reciclaje', tienda: 'Recicladora', caja: 'Contenedor o punto verde' }

function dentro([x, y], anillo) {
  let si = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x1, y1] = anillo[i]
    const [x2, y2] = anillo[j]
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) si = !si
  }
  return si
}

export function lugaresEn(limite) {
  if (!limite) return []
  const { type, coordinates } = limite.geometry
  const anillos = type === 'Polygon' ? [coordinates[0]] : coordinates.map((p) => p[0])
  return LUGARES.filter((l) => anillos.some((a) => dentro(l.lngLat, a)))
}
