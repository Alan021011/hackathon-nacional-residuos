// Orden de paradas: vecino más cercano y mejora 2-opt. Algoritmo clásico, sin IA.
// La matriz puede ser asimétrica (calles de un sentido); el recorrido empieza y termina en 0.
export function largoOrden(matriz, orden) {
  return orden.reduce((suma, i, k) => suma + matriz[i][orden[(k + 1) % orden.length]], 0)
}

export function ordenar(matriz) {
  const pendientes = new Set(matriz.map((_, i) => i).slice(1))
  let orden = [0]
  while (pendientes.size) {
    const desde = orden.at(-1)
    const sigue = [...pendientes].reduce((a, b) => (matriz[desde][b] < matriz[desde][a] ? b : a))
    orden.push(sigue)
    pendientes.delete(sigue)
  }
  let mejoro = true
  while (mejoro) {
    mejoro = false
    for (let i = 1; i < orden.length - 1; i++) {
      for (let j = i + 1; j < orden.length; j++) {
        const prueba = [...orden.slice(0, i), ...orden.slice(i, j + 1).reverse(), ...orden.slice(j + 1)]
        if (largoOrden(matriz, prueba) < largoOrden(matriz, orden) - 1) {
          orden = prueba
          mejoro = true
        }
      }
    }
  }
  return orden
}
