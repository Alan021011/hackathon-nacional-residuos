// Qué se permite en un lote lo deciden reglas fijas, no la IA: así se puede explicar y auditar.
import { objetoPorId } from '../data/detectables.js'

export const MINIMO = 0.12 // por debajo de esto la detección se descarta
export const SEGURO = 0.2 // por debajo de esto una persona debe revisarla

function area(c) {
  return Math.max(0, c.xmax - c.xmin) * Math.max(0, c.ymax - c.ymin)
}

function comun(a, b) {
  return area({
    xmin: Math.max(a.xmin, b.xmin),
    ymin: Math.max(a.ymin, b.ymin),
    xmax: Math.min(a.xmax, b.xmax),
    ymax: Math.min(a.ymax, b.ymax),
  })
}

export function solape(a, b) {
  const junto = comun(a, b)
  const union = area(a) + area(b) - junto
  return union ? junto / union : 0
}

// Repetido: recuadros muy superpuestos, o del mismo objeto y uno casi dentro del otro.
function repetido(a, b) {
  if (solape(a.caja, b.caja) >= 0.5) return true
  const menor = Math.min(area(a.caja), area(b.caja))
  return a.id === b.id && menor > 0 && comun(a.caja, b.caja) / menor > 0.8
}

// El modelo repite recuadros sobre el mismo objeto: queda solo el de mayor puntaje.
// Un recuadro que abarca toda la foto se descarta si hay otros objetos más precisos.
export function sinRepetidos(detecciones) {
  const validas = detecciones.filter((d) => d.puntaje >= MINIMO)
  const precisas = validas.filter((d) => area(d.caja) <= 0.85)
  const quedan = []
  for (const d of (precisas.length >= 2 ? precisas : validas).sort((a, b) => b.puntaje - a.puntaje)) {
    if (!quedan.some((q) => repetido(q, d))) quedan.push(d)
  }
  return quedan
}

// Un posible peligroso se avisa aunque el puntaje sea bajo.
export function estadoDe(deteccion, lote) {
  if (objetoPorId(deteccion.id).peligroso) return 'peligroso'
  if (!deteccion.revisada && deteccion.puntaje < (deteccion.seguro ?? SEGURO)) return 'dudoso'
  return lote.acepta.includes(deteccion.id) ? 'permitido' : 'no-permitido'
}

export function veredicto(detecciones, lote) {
  const cuenta = { permitido: 0, 'no-permitido': 0, peligroso: 0, dudoso: 0 }
  for (const d of detecciones) cuenta[estadoDe(d, lote)]++
  let nivel = 'sin-alertas'
  if (!detecciones.length) nivel = 'vacio'
  else if (cuenta.peligroso) nivel = 'peligro'
  else if (cuenta['no-permitido']) nivel = 'contaminado'
  else if (cuenta.dudoso) nivel = 'revisar'
  return { nivel, cuenta }
}

// Mensaje para quien clasifica: qué es y si puede pasar.
export function aviso(detecciones, lote) {
  const { nivel } = veredicto(detecciones, lote)
  const lista = (estado) =>
    [...new Set(detecciones.filter((d) => estadoDe(d, lote) === estado).map((d) => objetoPorId(d.id).nombre))].join(', ')
  const rechazados = lista('no-permitido')
  const dudas = lista('dudoso')
  const motivo = lote.id === 'organico' ? 'No es orgánico' : `No va en «${lote.nombre}»`

  if (nivel === 'peligro') {
    const otros = rechazados ? ` Tampoco pasa: ${rechazados}.` : ''
    return { nivel, titulo: '⛔ PELIGRO: NO PUEDE PASAR', detalle: `Es: ${lista('peligroso')}. Es un residuo peligroso: sepáralo.${otros}` }
  }
  if (nivel === 'contaminado') {
    const revisar = dudas ? ` Revisa también: ${dudas}.` : ''
    return { nivel, titulo: '⚠️ ADVERTENCIA: NO PUEDE PASAR', detalle: `Es: ${rechazados}. ${motivo}: retíralo.${revisar}` }
  }
  if (nivel === 'revisar') return { nivel, titulo: '🔎 REVISAR ANTES DE PASAR', detalle: `Podría ser: ${dudas}. Confírmalo a simple vista.` }
  if (nivel === 'sin-alertas') {
    return { nivel, titulo: '✅ PUEDE PASAR', detalle: `Es: ${lista('permitido')}. Confirma a simple vista que no haya nada más.` }
  }
  return { nivel, titulo: 'Sin objetos reconocidos', detalle: 'Acerca el objeto a la cámara. Esto no significa que pueda pasar.' }
}

const GRAVEDAD = { vacio: 0, 'sin-alertas': 1, revisar: 2, contaminado: 3, peligro: 4 }

// Evita que una advertencia parpadee: algo menos grave no la reemplaza enseguida.
export function sostener(previo, nuevo, ahora, plazo = 2000) {
  if (previo && GRAVEDAD[nuevo.nivel] < GRAVEDAD[previo.nivel] && ahora - previo.hora < plazo) return previo
  return { ...nuevo, hora: ahora }
}

// Une el modo rápido (más actual) con el repaso detallado (reconoce más cosas).
export function combinar(rapidas, detalladas) {
  const salida = rapidas.map((r) => {
    if (r.id !== 'botella') return r
    const fina = detalladas.find((d) => (d.id === 'pet' || d.id === 'vidrio') && repetido(r, d))
    return fina ? { ...r, id: fina.id } : r
  })
  for (const d of detalladas) {
    if (!salida.some((s) => repetido(s, d))) salida.push(d)
  }
  return salida
}
