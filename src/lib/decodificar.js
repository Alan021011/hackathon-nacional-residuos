// Convierte la salida cruda de D-FINE en detecciones. Este modelo puntúa cada clase por separado
// (sigmoide). La librería aplica softmax, la fórmula de otra familia (DETR), y distorsiona los puntajes.
const sigmoide = (x) => 1 / (1 + Math.exp(-x))

// logits: [consultas x clases]; cajas: [consultas x 4] como (centro x, centro y, ancho, alto) de 0 a 1.
export function decodificar(logits, cajas, clases, umbral) {
  const salida = []
  for (let q = 0; q * clases < logits.length; q++) {
    let mejor = 0
    for (let c = 1; c < clases; c++) {
      if (logits[q * clases + c] > logits[q * clases + mejor]) mejor = c
    }
    const puntaje = sigmoide(logits[q * clases + mejor])
    if (puntaje < umbral) continue
    const [x, y, ancho, alto] = [0, 1, 2, 3].map((i) => cajas[q * 4 + i])
    const dentro = (v) => Math.min(1, Math.max(0, v))
    salida.push({
      clase: mejor,
      puntaje,
      caja: { xmin: dentro(x - ancho / 2), ymin: dentro(y - alto / 2), xmax: dentro(x + ancho / 2), ymax: dentro(y + alto / 2) },
    })
  }
  return salida
}
