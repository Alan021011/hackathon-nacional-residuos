// Catálogo público de CICLO MAPS: une fuentes distintas en un mismo formato.
// Campos: id, tipo, nombre, lat, lng, recibe, horario, operador, fuente, fecha, verificacion, referencia.
import OSM_CBBA from './lugaresOsm.json' with { type: 'json' }
import OSM_SCZ from './lugaresSantaCruz.json' with { type: 'json' }
import RUTAS_SCZ from './rutasSantaCruz.json' with { type: 'json' }
import { CALENDARIO, DIAS, MUNICIPIOS, ZONAS } from './zonas.js'

// Tipos de lugar = capas del mapa.
export const CAPAS = [
  { id: 'contenedor', nombre: 'Contenedores', color: '#475569', ayuda: 'Contenedores grandes y puntos fijos para dejar la basura.' },
  { id: 'reciclaje', nombre: 'Reciclaje', color: '#1d6fd1', ayuda: 'Centros de acopio, recicladoras y cajas de reciclaje.' },
  { id: 'punto-limpio', nombre: 'Puntos limpios', color: '#b45309', ayuda: 'Para poda, escombros, llantas y objetos grandes.' },
  { id: 'compost', nombre: 'Compost y orgánicos', color: '#15803d', ayuda: 'Plantas, composteras y programas de orgánicos.' },
  { id: 'ciclo', nombre: 'Red CICLO', color: '#0c2a1b', ayuda: 'Contenedores inteligentes de CICLO con su nivel en vivo.' },
  { id: 'camion', nombre: 'Camiones y rutas', color: '#7c3aed', ayuda: 'Rutas y camiones de ejemplo: la posición se calcula con su horario, no es GPS.' },
  { id: 'reporte', nombre: 'Reportes de vecinos', color: '#dc2626', ayuda: 'Contenedores llenos, basurales o recojos que no pasaron, informados por vecinos.' },
]

export { RUTAS_SCZ }
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

// Contenedores comunitarios de la ruta de ejemplo SCZ-08 (vaciados por una volqueta roll on / roll off).
const contenedoresEjemplo = RUTAS_SCZ.rutas.flatMap((r) =>
  r.contenedores.map((c) => ({
    id: c.id, tipo: 'contenedor', nombre: c.nombre, lat: c.lngLat[1], lng: c.lngLat[0], recibe: ['basura'],
    referencia: c.calle, horario: `Vaciado: ${r.dias.map((d) => DIAS_CORTOS[d]).join(' y ')}, ${r.inicio} a ${r.fin} (ruta ${r.id})`,
    fuente: 'Ejemplo para la demo', fecha: RUTAS_SCZ.generado, verificacion: 'ejemplo',
  })),
)

const MATERIAL = { 'Plástico': 'plastico', 'Cartón': 'papel', Papel: 'papel', Vidrio: 'vidrio', Metal: 'metal', 'Orgánico': 'organico' }

// Cochabamba: lugares de OpenStreetMap que ya usaba el tablero de Rutas.
const cochabamba = OSM_CBBA.map((l) => ({
  id: l.id,
  tipo: l.tipo === 'planta' ? 'compost' : l.tipo === 'caja' ? 'reciclaje' : 'reciclaje',
  nombre: l.nombre,
  lat: l.lngLat[1],
  lng: l.lngLat[0],
  recibe: [...new Set(l.recibe.map((m) => MATERIAL[m]).filter(Boolean))],
  horario: l.horario || null,
  referencia: l.direccion || null,
  fuente: 'OpenStreetMap',
  fecha: '2026-12',
  verificacion: 'comunitario',
}))

const santaCruzOsm = OSM_SCZ.lugares.map((l) => ({ ...l, nombre: l.nombre.replace(/^contenedor de basura$/i, 'Contenedor de basura'), fecha: OSM_SCZ.descargado }))

// Puntos limpios publicados por EMACRUZ. Solo La Cueva tiene una posición aproximada (Feria Barrio Lindo, en OpenStreetMap).
// Los demás se listan con su referencia hasta tener coordenadas verificadas.
const EMACRUZ = { fuente: 'EMACRUZ, servicios: puntos limpios', fecha: '2026-12', horario: 'Lunes a domingo, 08:00 a 20:00 (publicado)' }
const RECIBE_PUNTO_LIMPIO = ['voluminosos']
const puntosLimpios = [
  { id: 'pl-la-cueva', nombre: 'Punto limpio La Cueva', referencia: 'Feria Barrio Lindo, Av. Brasil', lat: -17.7899, lng: -63.1527, verificacion: 'aproximada' },
  { id: 'pl-el-trillo', nombre: 'Punto limpio El Trillo', referencia: 'Av. El Trillo y 5.º anillo' },
  { id: 'pl-remanso', nombre: 'Punto limpio Remanso', referencia: 'Junto al condominio Holiday' },
  { id: 'pl-nuevo-palmar', nombre: 'Punto limpio Nuevo Palmar', referencia: 'Av. Internacional, entre Barrio Magisterio y La Laguna' },
  { id: 'pl-santos-dumont', nombre: 'Punto limpio Santos Dumont', referencia: 'Av. Santos Dumont, 6.º anillo' },
].map((p) => ({ tipo: 'punto-limpio', recibe: RECIBE_PUNTO_LIMPIO, lat: null, lng: null, verificacion: 'oficial', ...EMACRUZ, ...p }))

// Programa de orgánicos de EMACRUZ para grandes generadores: son lugares que participan, no puntos para el público.
const organicosScz = [
  {
    id: 'org-abasto', tipo: 'compost', nombre: 'Mercado Abasto (programa de orgánicos)', lat: -17.7962, lng: -63.2044,
    referencia: 'Participa en la recolección diferenciada de orgánicos de EMACRUZ. No recibe residuos del público.',
    recibe: [], fuente: 'EMACRUZ, gestión de residuos orgánicos', fecha: '2026-12', verificacion: 'aproximada', soloPrograma: true,
  },
  {
    id: 'org-el-triunfo', tipo: 'compost', nombre: 'C. C. El Triunfo, sector frutas (programa de orgánicos)', lat: null, lng: null,
    referencia: 'Participa en la recolección diferenciada de orgánicos. Sin coordenadas verificadas.',
    recibe: [], fuente: 'EMACRUZ, gestión de residuos orgánicos', fecha: '2026-12', verificacion: 'oficial', soloPrograma: true,
  },
]

export const LUGARES = [...santaCruzOsm, ...contenedoresEjemplo, ...puntosLimpios, ...organicosScz, ...cochabamba]

// Centros de las zonas de ejemplo de Cochabamba, con los días del calendario de ejemplo.
export const ZONAS_CBBA = MUNICIPIOS.flatMap((m) =>
  m.zonas.map((z) => {
    const [dLat, dLng] = m.ajuste?.[z] ?? ZONAS[z].corrimiento
    const dias = DIAS.filter((_, i) => CALENDARIO[i].includes(z))
    return { municipio: m.nombre, nombre: ZONAS[z].nombre, lat: m.centro[0] + dLat, lng: m.centro[1] + dLng, dias: dias.join(' y ') }
  }),
)

// Guía "¿Qué hago con…?": cómo prepararlo y qué capa o material buscar en el mapa.
export const GUIA = [
  { id: 'organico', nombre: 'Restos de comida', icono: 'hoja', como: 'Sepáralos de bolsas, envases y servilletas sucias. Escurre el líquido.', busca: { tipos: ['compost', 'ciclo'], material: 'organico' }, sino: 'Si no hay un punto de orgánicos cerca, compóstalos en casa o entrégalos en la recolección común bien cerrados.' },
  { id: 'papel', nombre: 'Papel y cartón', icono: 'reporte', como: 'Limpio y seco. Aplasta las cajas para que ocupen menos.', busca: { tipos: ['reciclaje'], material: 'papel' } },
  { id: 'plastico', nombre: 'Botellas y plásticos', icono: 'bote', como: 'Vacíalas, enjuágalas y aplástalas. Las tapas, aparte.', busca: { tipos: ['reciclaje', 'contenedor'], material: 'plastico' } },
  { id: 'vidrio', nombre: 'Vidrio', icono: 'listo', como: 'Botellas y frascos sin restos. Envuelve el vidrio roto antes de entregarlo.', busca: { tipos: ['reciclaje'], material: 'vidrio' } },
  { id: 'metal', nombre: 'Latas y metal', icono: 'ajuste', como: 'Latas vacías y aplastadas. La chatarra grande va a una chatarrería.', busca: { tipos: ['reciclaje'], material: 'metal' } },
  { id: 'electronicos', nombre: 'Aparatos electrónicos', icono: 'sensor', como: 'No los botes a la basura común: tienen piezas tóxicas y valiosas.', busca: { tipos: ['reciclaje'], material: 'electronicos' } },
  { id: 'pilas', nombre: 'Pilas y baterías', icono: 'alerta', como: 'Guárdalas en un frasco seco, sin mezclarlas con la basura. Son residuos peligrosos.', busca: { tipos: ['reciclaje'], material: 'pilas' }, sino: 'Todavía no tenemos un punto verificado para pilas en esta zona. No las botes a la basura común.' },
  { id: 'aceite', nombre: 'Aceite de cocina usado', icono: 'diesel', como: 'Déjalo enfriar y guárdalo en una botella cerrada. Nunca por el desagüe.', busca: { tipos: ['reciclaje'], material: 'aceite' }, sino: 'Todavía no tenemos un punto verificado para aceite usado en esta zona.' },
  { id: 'voluminosos', nombre: 'Poda, escombros y objetos grandes', icono: 'camion', como: 'Llévalos a un punto limpio. No los dejes en la calle.', busca: { tipos: ['punto-limpio'], material: 'voluminosos' } },
]
