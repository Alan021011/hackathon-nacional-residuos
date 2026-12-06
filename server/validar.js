// Validación de lo que llega de los celulares. Nunca se confía en el cliente.

const MATERIALES = ['pet', 'carton', 'vidrio', 'papel', 'metal']
const CLASES = [...MATERIALES, 'organico', 'especial', 'ninguno']
const ESTADOS = ['aceptada', 'rechazada']
const ID = /^[A-Za-z0-9_-]{1,64}$/

const texto = (v, max = 80) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const numero = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

function resultado(errores, valor) {
  return errores.length ? { ok: false, errores } : { ok: true, valor }
}

export function validarSolicitud(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (!texto(c.recolectorId, 64)) e.push('recolectorId es obligatorio.')
  if (!texto(c.recolector)) e.push('recolector es obligatorio.')
  if (!MATERIALES.includes(c.material)) e.push('material desconocido.')
  if (!numero(c.kg, 0.1, 5000)) e.push('kg debe estar entre 0.1 y 5000.')
  if (!texto(c.zona, 40)) e.push('zona es obligatoria.')
  let ia = null
  if (c.ia != null) {
    if (!CLASES.includes(c.ia.sugerida) || !numero(c.ia.confianza, 0, 1)) e.push('ia inválida.')
    else ia = { sugerida: c.ia.sugerida, confianza: c.ia.confianza }
  }
  return resultado(e, {
    id: c.id, recolectorId: c.recolectorId, recolector: c.recolector.trim(),
    material: c.material, kg: c.kg, zona: c.zona.trim(), ia,
  })
}

export function validarRespuesta(c) {
  return ESTADOS.includes(c?.estado) ? resultado([], c.estado) : resultado(['estado debe ser aceptada o rechazada.'])
}

export function validarPunto(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (!texto(c.nombre, 60)) e.push('nombre es obligatorio.')
  if (!texto(c.departamento, 40)) e.push('departamento es obligatorio.')
  if (!numero(c.lat, -23, -9) || !numero(c.lng, -70, -57)) e.push('ubicación fuera de Bolivia.')
  const precios = {}
  for (const [id, v] of Object.entries(c.precios ?? {})) {
    if (MATERIALES.includes(id) && numero(v, 0.01, 100)) precios[id] = v
  }
  if (!Object.keys(precios).length) e.push('al menos un precio válido (Bs/kg).')
  return resultado(e, {
    id: c.id, nombre: c.nombre?.trim(), departamento: c.departamento, transporte: Boolean(c.transporte),
    precios, zona: c.zona ?? c.departamento, etiqueta: c.etiqueta ?? c.departamento, lat: c.lat, lng: c.lng,
  })
}

export function validarRevision(c) {
  const e = []
  if (!ID.test(c?.id ?? '')) e.push('id inválido.')
  if (!CLASES.includes(c?.sugerida) || !CLASES.includes(c?.confirmada)) e.push('clase desconocida.')
  if (!numero(c?.confianza, 0, 1)) e.push('confianza entre 0 y 1.')
  return resultado(e, { id: c?.id, sugerida: c?.sugerida, confianza: c?.confianza, confirmada: c?.confirmada })
}

const FUENTES = ['nfc-simulado', 'boton-simulado', 'sensor']

// Depósito en un contenedor. Sin kg se usa el de la configuración del contenedor (un toque NFC = un depósito).
export function validarDeposito(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (c.kg != null && !numero(c.kg, 0.01, 500)) e.push('kg debe estar entre 0.01 y 500.')
  if (!FUENTES.includes(c.fuente)) e.push(`fuente debe ser ${FUENTES.join(', ')}.`)
  return resultado(e, { id: c.id, kg: c.kg ?? null, fuente: c.fuente })
}

export function validarRecojo(c) {
  return ID.test(c?.id ?? '') ? resultado([], { id: c.id }) : resultado(['id inválido.'])
}
