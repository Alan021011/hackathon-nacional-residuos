// ¿El bote de orgánicos tiene material que no corresponde (bolsas, botellas, envases)?
// Con IA: el mismo CLIP del detector, con frases para "limpio" y "contaminado". Corre en el celular; la foto no sale.
// Sin IA (para comparar con los mismos casos): una regla por colores.
import { cargarModelo } from './clasificador.js'

export const UMBRAL_CONTAMINACION = 0.6 // por debajo, la IA dice "dudoso" y decide la persona

const FRASES = [
  ['limpio', 'a photo of food scraps and vegetable peels in a bin'],
  ['limpio', 'a photo of organic kitchen waste only'],
  ['limpio', 'a photo of fruit and vegetable waste'],
  ['contaminado', 'a photo of food waste mixed with plastic bags'],
  ['contaminado', 'a photo of organic waste with plastic bottles and packaging'],
  ['contaminado', 'a photo of mixed garbage with plastic, cans and food'],
]

export async function revisarConIa(url, alAvanzar) {
  const modelo = await cargarModelo(alAvanzar)
  const salida = await modelo(url, FRASES.map(([, f]) => f), { hypothesis_template: '{}' })
  const puntaje = { limpio: 0, contaminado: 0 }
  for (const { label, score } of salida) puntaje[FRASES.find(([, f]) => f === label)[0]] += score
  const [ganadora, confianza] = Object.entries(puntaje).sort((a, b) => b[1] - a[1])[0]
  return { sugerida: confianza >= UMBRAL_CONTAMINACION ? ganadora : 'dudoso', confianza }
}

// Regla sin IA: los plásticos de bolsa suelen ser blancos, negros, azules o muy saturados; lo orgánico, verdes, marrones y amarillos.
// Si más del 20% de los píxeles parecen de plástico, se marca contaminado.
export function esPixelPlastico(r, g, b) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const sat = max ? (max - min) / max : 0
  if (max > 215 && sat < 0.12) return true // blanco
  if (b === max && b - r > 30 && sat > 0.3) return true // azul
  if (r === max && b > g && sat > 0.45) return true // rosado / fucsia
  return false
}

export function revisarConRegla(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const lado = 48
      const lienzo = document.createElement('canvas')
      lienzo.width = lienzo.height = lado
      const ctx = lienzo.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0, lado, lado)
      const d = ctx.getImageData(0, 0, lado, lado).data
      let plastico = 0
      for (let i = 0; i < d.length; i += 4) if (esPixelPlastico(d[i], d[i + 1], d[i + 2])) plastico++
      resolve(plastico / (lado * lado) > 0.2 ? 'contaminado' : 'limpio')
    }
    img.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    img.src = url
  })
}
