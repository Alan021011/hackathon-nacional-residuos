import RUTAS from '../data/rutasZonas.json'
import { CALENDARIO, DIAS, SUPUESTOS, ZONAS } from '../data/zonas.js'

function distancia(a, b) {
  return Math.hypot(b[1] - a[1], (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180))
}

function preparar(ruta) {
  const cortes = [0]
  for (let i = 1; i < ruta.linea.length; i++) cortes.push(cortes[i - 1] + distancia(ruta.linea[i - 1], ruta.linea[i]))
  const total = cortes.at(-1) || 1
  // Fracción del recorrido en la que queda cada parada, buscando siempre hacia adelante.
  let desde = 0
  const fracciones = ruta.paradas.map(({ lngLat }) => {
    let mejor = desde
    for (let i = desde; i < ruta.linea.length; i++) {
      if (distancia(ruta.linea[i], lngLat) < distancia(ruta.linea[mejor], lngLat) - 1e-7) mejor = i
      if (distancia(ruta.linea[i], lngLat) < 0.00005) { mejor = i; break }
    }
    desde = mejor
    return cortes[mejor] / total
  })
  return { ...ruta, nombre: ZONAS[ruta.zona].nombre, cortes, total, fracciones }
}

const PREPARADAS = RUTAS.map(preparar)

export const ESTADOS = {
  completada: { nombre: 'Completada', plural: 'Completadas', color: '#1f9d55' },
  enruta: { nombre: 'En curso', plural: 'En curso', color: '#1a73e8' },
  retrasada: { nombre: 'Retrasada', plural: 'Retrasadas', color: '#f28c28' },
  pendiente: { nombre: 'Pendiente', plural: 'Pendientes', color: '#8e5bd9' },
  sin: { nombre: 'Sin asignar', plural: 'Sin asignar', color: '#9aa5ad' },
}

export const rutasDe = (municipio) => PREPARADAS.filter((r) => r.municipio === municipio)
export const tocaEn = (dia) => CALENDARIO[dia].map((id) => ZONAS[id].nombre)

// La semana empieza el lunes: el domingo cuenta como día 7.
const enSemana = (dia) => (dia === 0 ? 7 : dia)

function estadoDe(zona, dia) {
  const turno = CALENDARIO[dia].indexOf(zona)
  // SIMULACIÓN: el segundo camión del día aparece retrasado.
  if (turno >= 0) return turno === 1 ? 'retrasada' : 'enruta'
  const dias = [1, 2, 3, 4, 5, 6, 7].filter((d) => CALENDARIO[d % 7].includes(zona))
  if (!dias.length) return 'sin'
  return dias.some((d) => d < enSemana(dia)) ? 'completada' : 'pendiente'
}

function proximoDia(zona, dia) {
  const d = [1, 2, 3, 4, 5, 6, 7].find((x) => x > enSemana(dia) && CALENDARIO[x % 7].includes(zona))
  return d === undefined ? '' : DIAS[d % 7].toLowerCase()
}

export function posicion(ruta, avance) {
  const meta = avance * ruta.total
  let i = 1
  while (i < ruta.cortes.length - 1 && ruta.cortes[i] < meta) i++
  const a = ruta.linea[i - 1]
  const b = ruta.linea[i]
  const paso = ruta.cortes[i] - ruta.cortes[i - 1]
  const k = paso ? Math.min(Math.max((meta - ruta.cortes[i - 1]) / paso, 0), 1) : 0
  return { lngLat: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], haciaOeste: b[0] < a[0] }
}

export const horas = (km, paradas) => km / SUPUESTOS.kmPorHora + (paradas * SUPUESTOS.minutosPorParada) / 60

export function totales(rutas, campo = 'km') {
  const km = rutas.reduce((s, r) => s + r[campo], 0)
  const paradas = rutas.reduce((s, r) => s + r.paradas.length, 0)
  const litros = km * SUPUESTOS.litrosPorKm
  return { km, paradas, horas: horas(km, paradas), litros, bs: litros * SUPUESTOS.bsPorLitro }
}

export const ahorro = (rutas) => {
  const lista = totales(rutas, 'kmLista').km
  return lista ? (1 - totales(rutas).km / lista) * 100 : 0
}

// SIMULACIÓN: no hay GPS. Los camiones del día avanzan solos.
export function simular(rutas, dia, segundos) {
  return rutas.map((ruta, i) => {
    const estado = estadoDe(ruta.zona, dia)
    const activa = estado === 'enruta' || estado === 'retrasada'
    let avance = estado === 'completada' ? 1 : 0
    if (activa) avance = ((estado === 'retrasada' ? 0.18 : 0.46) + segundos / (estado === 'retrasada' ? 420 : 260)) % 1
    const hechas = estado === 'completada' ? ruta.paradas.length : activa ? ruta.fracciones.filter((f) => f <= avance).length : 0
    const siguiente = activa ? ruta.fracciones[hechas] : undefined
    const eta = siguiente === undefined ? null : Math.max(1, Math.round(horas((siguiente - avance) * ruta.km, 0) * 60))
    // Los camiones que no están saliendo se dibujan en su última o primera parada.
    const dibujo = activa ? avance : estado === 'completada' ? ruta.fracciones.at(-1) : ruta.fracciones[0]
    return {
      ...ruta,
      ...ESTADOS[estado],
      nombre: ruta.nombre,
      estadoNombre: ESTADOS[estado].nombre,
      estado,
      activa,
      avance,
      hechas,
      falta: ruta.paradas.length - hechas,
      eta,
      proximo: estado === 'pendiente' ? proximoDia(ruta.zona, dia) : '',
      camion: `CB-${101 + i}`,
      ...posicion(ruta, dibujo),
    }
  })
}
