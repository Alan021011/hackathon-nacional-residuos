import { CLASES } from '../data/clases.js'

// La etiqueta correcta sale del nombre del archivo: "pet_01.jpg", "carton-3.png".
export function etiquetaDeArchivo(nombre) {
  const inicio = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/^[a-z]+/)?.[0]
  return CLASES.some((c) => c.id === inicio) ? inicio : null
}

export function resumir(filas) {
  const aciertos = (campo) => filas.filter((f) => f[campo] === f.real).length
  return { total: filas.length, ia: aciertos('ia'), color: aciertos('color') }
}

export function aCsv(filas) {
  const lineas = filas.map((f) => [f.archivo, f.real, f.ia, f.confianza.toFixed(3), f.color, f.ms].join(','))
  return ['archivo,real,ia,confianza,sin_ia_color,ms', ...lineas].join('\n')
}
