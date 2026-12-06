// Recorrido animado del camión sobre la ruta de recojo: avanza por la línea y se detiene un momento en cada parada.
// Funciones puras (sin mapa) para poder probarlas.

const metros = ([lat1, lng1], [lat2, lng2]) => {
  const rad = Math.PI / 180
  const x = (lng2 - lng1) * rad * Math.cos(((lat1 + lat2) / 2) * rad)
  const y = (lat2 - lat1) * rad
  return Math.hypot(x, y) * 6371000
}

// linea: [[lat, lng], ...]; paradas: [{ lat, lng }] en el orden de visita.
// Cada parada se ubica en el punto de la línea más cercano, siempre hacia adelante.
export function prepararRecorrido(linea, paradas) {
  const cortes = [0]
  for (let i = 1; i < linea.length; i++) cortes.push(cortes[i - 1] + metros(linea[i - 1], linea[i]))
  const marcas = []
  let desde = 0
  for (const p of paradas) {
    let mejor = desde
    let menor = Infinity
    for (let i = desde; i < linea.length; i++) {
      const d = metros(linea[i], [p.lat, p.lng])
      if (d < menor) { menor = d; mejor = i }
    }
    marcas.push(cortes[mejor])
    desde = mejor
  }
  return { linea, cortes, total: cortes[cortes.length - 1], marcas }
}

// Duración total en ms: recorrer la línea en `viajeMs` más una pausa en cada parada.
export const duracion = (r, { viajeMs = 24000, pausaMs = 1400 } = {}) => viajeMs + r.marcas.length * pausaMs

// Dónde está el camión a los `ms` de empezar: posición, rumbo (0 = norte), paradas ya atendidas y si terminó.
export function enMomento(r, ms, { viajeMs = 24000, pausaMs = 1400 } = {}) {
  const velocidad = r.total / viajeMs // metros por ms
  let distancia = 0
  let t = Math.max(ms, 0)
  let atendidas = 0
  let parado = false
  for (const marca of r.marcas) {
    const tramo = (marca - distancia) / (velocidad || 1)
    if (t < tramo) { distancia += t * velocidad; t = 0; break }
    t -= tramo
    distancia = marca
    if (t < pausaMs) { parado = true; atendidas++; t = 0; break }
    t -= pausaMs
    atendidas++
  }
  if (t > 0) distancia = Math.min(distancia + t * velocidad, r.total)
  return { ...puntoEn(r, distancia), atendidas, parado, fin: ms >= duracion(r, { viajeMs, pausaMs }) }
}

function puntoEn(r, distancia) {
  const { linea, cortes } = r
  if (linea.length === 1) return { lat: linea[0][0], lng: linea[0][1], rumbo: 0 }
  let i = 1
  while (i < linea.length - 1 && cortes[i] < distancia) i++
  const a = linea[i - 1]
  const b = linea[i]
  const paso = cortes[i] - cortes[i - 1]
  const k = paso ? Math.min(Math.max((distancia - cortes[i - 1]) / paso, 0), 1) : 0
  const rumbo = (Math.atan2((b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), b[0] - a[0]) * 180) / Math.PI
  return { lat: a[0] + (b[0] - a[0]) * k, lng: a[1] + (b[1] - a[1]) * k, rumbo }
}
