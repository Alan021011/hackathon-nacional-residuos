// Recorridos de demostración sobre el eje de Cochabamba.
// Siguen el valle (Blanco Galindo, norte y Sacaba), no son el GPS de una empresa.

export const RUTAS_COCHABAMBA = [
  {
    id: 'eje',
    nombre: 'Eje Vinto–Sacaba',
    color: '#2563eb',
    puntos: [
      [-17.404, -66.348],
      [-17.399, -66.322],
      [-17.396, -66.300],
      [-17.392, -66.278],
      [-17.386, -66.255],
      [-17.383, -66.232],
      [-17.385, -66.208],
      [-17.389, -66.184],
      [-17.393, -66.164],
      [-17.395, -66.145],
      [-17.398, -66.118],
      [-17.401, -66.086],
      [-17.404, -66.052],
      [-17.406, -66.028],
    ],
    carros: [
      { id: 'eje-1', fase: 0.08, segundos: 70 },
      { id: 'eje-2', fase: 0.55, segundos: 70 },
    ],
  },
  {
    id: 'norte',
    nombre: 'Norte Tiquipaya',
    color: '#ea580c',
    puntos: [
      [-17.328, -66.208],
      [-17.342, -66.214],
      [-17.356, -66.222],
      [-17.370, -66.234],
      [-17.382, -66.248],
      [-17.386, -66.255],
    ],
    carros: [{ id: 'norte-1', fase: 0.2, segundos: 42 }],
  },
  {
    id: 'sur',
    nombre: 'Sur Quillacollo',
    color: '#7c3aed',
    puntos: [
      [-17.428, -66.300],
      [-17.418, -66.286],
      [-17.408, -66.272],
      [-17.398, -66.262],
      [-17.390, -66.255],
      [-17.386, -66.255],
    ],
    carros: [{ id: 'sur-1', fase: 0.4, segundos: 38 }],
  },
  {
    id: 'sacaba',
    nombre: 'Sacaba centro',
    color: '#db2777',
    puntos: [
      [-17.392, -66.078],
      [-17.398, -66.062],
      [-17.406, -66.048],
      [-17.414, -66.038],
      [-17.408, -66.030],
      [-17.400, -66.034],
    ],
    carros: [{ id: 'sacaba-1', fase: 0.15, segundos: 36 }],
  },
]

function tramo(a, b) {
  const dLat = b[0] - a[0]
  const dLng = b[1] - a[1]
  return Math.hypot(dLat, dLng * Math.cos((a[0] * Math.PI) / 180))
}

export function largo(puntos) {
  const cortes = [0]
  for (let i = 1; i < puntos.length; i += 1) cortes.push(cortes[i - 1] + tramo(puntos[i - 1], puntos[i]))
  return cortes
}

export function enCamino(puntos, cortes, avance) {
  const total = cortes[cortes.length - 1] || 1
  let resto = ((avance % 1) + 1) % 1 * total
  for (let i = 1; i < puntos.length; i += 1) {
    const paso = cortes[i] - cortes[i - 1]
    if (resto <= paso || i === puntos.length - 1) {
      const k = paso === 0 ? 0 : Math.min(resto / paso, 1)
      const a = puntos[i - 1]
      const b = puntos[i]
      const lat = a[0] + (b[0] - a[0]) * k
      const lng = a[1] + (b[1] - a[1]) * k
      const rumbo = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
      return { lat, lng, rumbo }
    }
    resto -= paso
  }
  const fin = puntos[puntos.length - 1]
  return { lat: fin[0], lng: fin[1], rumbo: 0 }
}
