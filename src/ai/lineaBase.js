// Alternativa sin IA para comparar: decide solo por el color promedio del centro de la foto.
export function clasePorColor(r, g, b) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const saturacion = max ? (max - min) / max : 0
  if (max < 60) return 'especial'
  if (saturacion < 0.12) return max > 185 ? 'papel' : 'metal'
  if (g === max) return saturacion > 0.45 ? 'organico' : 'vidrio'
  if (r === max) return g > b ? 'carton' : 'organico'
  return 'pet'
}

export function clasificarPorColor(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const lado = 32
      const lienzo = document.createElement('canvas')
      lienzo.width = lienzo.height = lado
      const ctx = lienzo.getContext('2d')
      ctx.drawImage(img, img.width * 0.2, img.height * 0.2, img.width * 0.6, img.height * 0.6, 0, 0, lado, lado)
      const datos = ctx.getImageData(0, 0, lado, lado).data
      const total = [0, 0, 0]
      for (let i = 0; i < datos.length; i += 4) {
        for (let c = 0; c < 3; c++) total[c] += datos[i + c]
      }
      resolve(clasePorColor(...total.map((v) => v / (lado * lado))))
    }
    img.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    img.src = url
  })
}
