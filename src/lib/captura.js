// Reduce la imagen y la devuelve como JPG, venga del video o de un archivo.
export function aFoto(origen, ancho, alto, { maximo = 960, calidad = 0.9 } = {}) {
  const escala = Math.min(1, maximo / ancho)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(ancho * escala)
  lienzo.height = Math.round(alto * escala)
  lienzo.getContext('2d').drawImage(origen, 0, 0, lienzo.width, lienzo.height)
  return new Promise((resolve, reject) => {
    lienzo.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo capturar.'))), 'image/jpeg', calidad)
  })
}
