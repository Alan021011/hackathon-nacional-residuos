// Miniatura del objeto: recorta la foto alrededor del recuadro (con margen) y la devuelve como texto JPG.
export async function miniatura(foto, caja, { lado = 260, margen = 0.15 } = {}) {
  const imagen = await createImageBitmap(foto)
  try {
    const ancho = (caja.xmax - caja.xmin) * imagen.width
    const alto = (caja.ymax - caja.ymin) * imagen.height
    const x = Math.max(0, caja.xmin * imagen.width - ancho * margen)
    const y = Math.max(0, caja.ymin * imagen.height - alto * margen)
    const w = Math.min(imagen.width - x, ancho * (1 + 2 * margen))
    const h = Math.min(imagen.height - y, alto * (1 + 2 * margen))
    const escala = Math.min(1, lado / Math.max(w, h))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.max(1, Math.round(w * escala))
    lienzo.height = Math.max(1, Math.round(h * escala))
    lienzo.getContext('2d').drawImage(imagen, x, y, w, h, 0, 0, lienzo.width, lienzo.height)
    return lienzo.toDataURL('image/jpeg', 0.75)
  } finally {
    imagen.close()
  }
}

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
