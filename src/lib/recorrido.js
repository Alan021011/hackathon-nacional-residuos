// Punto de una ruta según cuánto avanzó (0..1). Separado de rutas.js para usarlo sin cargar los datos.
export function posicion(ruta, avance) {
  const meta = avance * ruta.total
  let i = 1
  while (i < ruta.cortes.length - 1 && ruta.cortes[i] < meta) i++
  const a = ruta.linea[i - 1]
  const b = ruta.linea[i]
  const paso = ruta.cortes[i] - ruta.cortes[i - 1]
  const k = paso ? Math.min(Math.max((meta - ruta.cortes[i - 1]) / paso, 0), 1) : 0
  return { lngLat: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], haciaOeste: b[0] < a[0] }
}
