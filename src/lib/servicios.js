// CICLO MAPS: qué servicio de recolección tiene un punto y qué hay cerca.
// Cada dato lleva su fuente, su fecha y cuán verificado está. Sin datos, se dice "sin datos" (nunca se inventa).

// Cuán confiable es un dato. Se muestra como etiqueta junto a cada horario o punto.
export const VERIFICACION = {
  oficial: { texto: 'Oficial', ayuda: 'Publicado por el municipio o la empresa de aseo.' },
  provisional: { texto: 'Oficial provisional', ayuda: 'Publicado por el municipio, pero para una situación temporal. Puede haber cambiado.' },
  aproximada: { texto: 'Ubicación aproximada', ayuda: 'El servicio es oficial, pero la posición en el mapa es aproximada.' },
  comunitario: { texto: 'Comunitario', ayuda: 'Cargado por la comunidad en OpenStreetMap. Puede estar desactualizado.' },
  ciclo: { texto: 'Red CICLO en vivo', ayuda: 'Contenedor de CICLO: el estado llega en vivo.' },
  ejemplo: { texto: 'Ejemplo', ayuda: 'Dato de ejemplo para la demo. No es el servicio real.' },
  'sin-datos': { texto: 'Sin datos', ayuda: 'Todavía no tenemos información de esta zona.' },
  'sin-verificar': { texto: 'Sin verificar', ayuda: 'Lo informó un vecino; todavía nadie lo revisó.' },
  simulado: { texto: 'Simulado', ayuda: 'Camión de ejemplo: su posición se calcula con el horario de la ruta. No es GPS.' },
}

const RADIO_TIERRA_M = 6371000
export function metros(a, b) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(h))
}

export const distanciaTexto = (m, loc = 'es-BO') => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString(loc, { maximumFractionDigits: 1 })} km`)

// --- Santa Cruz de la Sierra -------------------------------------------------------------------
// Horarios por anillo/distrito del comunicado municipal del 9 de julio de 2026, publicado durante la
// contingencia por escasez de diésel. Por eso se marcan como "provisional". Fuente reunida por el equipo.
export const PLAZA_SCZ = { lat: -17.7833, lng: -63.1821 }
const FUENTE_SCZ = {
  fuente: 'Gobierno Autónomo Municipal de Santa Cruz (gmsantacruz.gob.bo), comunicado de frecuencias y turnos',
  fecha: '2026-07-09',
  verificacion: 'provisional',
  nota: 'Se publicó durante la contingencia por escasez de diésel. Confirma con EMACRUZ si sigue vigente.',
}
// Radios aproximados de los anillos medidos desde la plaza. Los anillos no son círculos: es una estimación.
const ANILLOS_KM = { primero: 1.15, segundo: 2.1, cuarto: 4.3 }

function servicioSantaCruz(punto) {
  const km = metros(PLAZA_SCZ, punto) / 1000
  const base = { municipio: 'Santa Cruz de la Sierra', modalidad: 'mixta', ...FUENTE_SCZ }
  const estimado = 'El anillo se estima por la distancia a la plaza; confirma tu distrito.'
  if (km < ANILLOS_KM.primero)
    return { ...base, zona: 'Casco Viejo (dentro del 1.er anillo)', opciones: [{ dias: 'Lunes a domingo', ventana: 'Turno nocturno' }], estimado }
  if (km < ANILLOS_KM.segundo)
    return { ...base, zona: 'Entre el 1.er y el 2.º anillo', opciones: [{ dias: 'Lunes a sábado', ventana: 'Desde las 19:00' }], estimado }
  if (km < ANILLOS_KM.cuarto)
    return {
      ...base,
      zona: 'Entre el 2.º y el 4.º anillo',
      opciones: [
        { distritos: 'Distritos 1 y 2', dias: 'Lunes, miércoles y viernes', ventana: 'Desde las 19:00' },
        { distritos: 'Distritos 3 y 4', dias: 'Martes, jueves y sábado', ventana: 'Desde las 19:00' },
      ],
      estimado: `${estimado} El día depende de tu distrito.`,
    }
  if (km < 14)
    return {
      ...base,
      zona: 'Fuera del 4.º anillo',
      opciones: [
        { distritos: 'Distritos 5 al 8', dias: 'Lunes, miércoles y viernes', ventana: '07:00 a 15:00' },
        { distritos: 'Distritos 9 al 14', dias: 'Martes, jueves y sábado', ventana: '07:00 a 15:00' },
        { distritos: 'Distrito 15', dias: 'Sábado', ventana: 'Durante el día' },
      ],
      estimado: `${estimado} El día depende de tu distrito.`,
    }
  return null
}

// --- Cochabamba (zonas y calendario de EJEMPLO del tablero de Rutas) -----------------------------
export const CERCADO_CBBA = { lat: -17.3935, lng: -66.157 }

function servicioCochabamba(punto, zonas) {
  if (metros(CERCADO_CBBA, punto) > 20000 || !zonas) return null
  // La zona más cercana entre las de ejemplo (norte, sur, este, oeste, centro de cada municipio).
  const cercana = zonas.reduce((a, b) => (metros(punto, a) <= metros(punto, b) ? a : b))
  return {
    municipio: cercana.municipio,
    zona: cercana.nombre,
    modalidad: 'puerta',
    opciones: [{ dias: cercana.dias || 'Sin día asignado', ventana: 'Horario por confirmar' }],
    fuente: 'Calendario de ejemplo del prototipo (no es el cronograma oficial)',
    fecha: null,
    verificacion: 'ejemplo',
    nota: 'Hay que confirmar el cronograma con la empresa de aseo del municipio.',
  }
}

export const MODALIDAD = {
  puerta: 'Recolección puerta a puerta: el camión pasa por tu calle; saca la basura poco antes del horario.',
  contenedores: 'Contenedores comunitarios: llevas la basura a un contenedor grande que luego se vacía.',
  mixta: 'Servicio mixto: puerta a puerta en la mayoría de las calles y contenedores comunitarios en algunos barrios.',
}

// Servicio de recolección para un punto. `zonasCbba`: centros de las zonas de ejemplo con sus días.
export function servicioEn(punto, { zonasCbba } = {}) {
  return (
    servicioSantaCruz(punto) ??
    servicioCochabamba(punto, zonasCbba) ?? {
      municipio: null,
      zona: null,
      modalidad: null,
      opciones: [],
      fuente: null,
      fecha: null,
      verificacion: 'sin-datos',
      nota: 'Todavía no tenemos el servicio de esta zona. Consulta con tu municipio.',
    }
  )
}

// Los lugares más cercanos de un tipo, con su distancia.
export function cercanos(punto, lugares, { tipos, material, max = 3, radioM = 8000 } = {}) {
  return lugares
    .filter((l) => l.lat != null && (!tipos || tipos.includes(l.tipo)) && (!material || l.recibe?.includes(material)))
    .map((l) => ({ ...l, distancia: metros(punto, l) }))
    .filter((l) => l.distancia <= radioM)
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, max)
}

// Une lugares de varias fuentes sin repetir: si dos están a menos de 25 m y son del mismo tipo, queda el primero.
export function unir(...listas) {
  const salida = []
  for (const l of listas.flat()) {
    if (l.lat != null && salida.some((x) => x.tipo === l.tipo && x.lat != null && metros(x, l) < 25)) continue
    if (!salida.some((x) => x.id === l.id)) salida.push(l)
  }
  return salida
}
