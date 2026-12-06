// Camiones de EJEMPLO: dónde estaría cada uno según la hora, y cuándo pasaría por un punto.
// La posición se calcula suponiendo velocidad constante dentro de su horario. No es GPS.
import { posicion } from './recorrido.js'
import { metros } from './servicios.js'

export const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const PASA_A_MENOS_DE_M = 450 // la ruta "pasa por tu zona" si su recorrido queda a menos de esto

export const minutos = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const hora = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

export function prepararRuta(r) {
  const cortes = [0]
  for (let i = 1; i < r.linea.length; i++) {
    const [a, b] = [r.linea[i - 1], r.linea[i]]
    cortes.push(cortes[i - 1] + Math.hypot(b[1] - a[1], (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)))
  }
  return { ...r, cortes, total: cortes.at(-1) || 1, desde: minutos(r.inicio), hasta: minutos(r.fin) }
}

const minutoDelDia = (fecha) => fecha.getHours() * 60 + fecha.getMinutes() + fecha.getSeconds() / 60

// ¿Está trabajando ahora? Si sí, cuánto avanzó (0..1) y dónde está.
export function estadoRuta(r, fecha) {
  const m = minutoDelDia(fecha)
  const hoy = r.dias.includes(fecha.getDay())
  if (hoy && m >= r.desde && m < r.hasta) {
    const avance = (m - r.desde) / (r.hasta - r.desde)
    return { activa: true, avance, lngLat: posicion(r, avance).lngLat }
  }
  return { activa: false, avance: null, lngLat: null }
}

// Fracción de la ruta más cercana a un punto, y a cuántos metros queda.
export function puntoMasCercano(r, punto) {
  let mejor = { i: 0, d: Infinity }
  r.linea.forEach(([lng, lat], i) => {
    const d = metros(punto, { lat, lng })
    if (d < mejor.d) mejor = { i, d }
  })
  return { fraccion: r.cortes[mejor.i] / r.total, distancia: mejor.d }
}

// Cuándo pasa la ruta por el punto: en camino (en N minutos), ya pasó hoy, o el próximo día de servicio.
export function llegada(r, punto, fecha) {
  const { fraccion, distancia } = puntoMasCercano(r, punto)
  if (distancia > PASA_A_MENOS_DE_M) return null
  const alPunto = r.desde + fraccion * (r.hasta - r.desde)
  const m = minutoDelDia(fecha)
  const dia = fecha.getDay()
  const base = { ruta: r, distancia, hora: hora(alPunto) }
  if (r.dias.includes(dia)) {
    if (m < alPunto) {
      const enMin = Math.round(alPunto - m)
      return m >= r.desde ? { ...base, tipo: 'en-camino', enMin } : { ...base, tipo: 'hoy', enMin }
    }
    if (m < r.hasta) return { ...base, tipo: 'ya-paso' }
  }
  for (let k = 1; k <= 7; k++) {
    const otro = (dia + k) % 7
    if (r.dias.includes(otro)) return { ...base, tipo: 'proximo', dia: k === 1 ? 'mañana' : `el ${DIAS_SEMANA[otro]}`, diaNum: otro, manana: k === 1 }
  }
  return null
}

// en = true: el mismo texto en inglés ("Monday, Wednesday and Friday").
export function diasTexto(dias, en = false) {
  if (en) {
    if (dias.length === 7) return 'Every day'
    if (dias.length === 6 && !dias.includes(0)) return 'Monday to Saturday'
    const n = [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d)).map((d) => DAYS[d])
    return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0]
  }
  if (dias.length === 7) return 'Todos los días'
  if (dias.length === 6 && !dias.includes(0)) return 'Lunes a sábado'
  const nombres = [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d)).map((d) => DIAS_SEMANA[d])
  const texto = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
