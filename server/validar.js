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

const REVISADO = ['limpio', 'contaminado']

// Recojo del operador: kg retirados (opcional) y la revisión de la foto (sugerencia de la IA, de la regla y lo que confirmó la persona).
export function validarRecojo(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (c.kg != null && !numero(c.kg, 0, 500)) e.push('kg debe estar entre 0 y 500.')
  let revision = null
  if (c.revision != null) {
    const { ia, regla, confirmada } = c.revision
    if (!REVISADO.includes(confirmada)) e.push('revision.confirmada debe ser limpio o contaminado.')
    if (regla != null && !REVISADO.includes(regla)) e.push('revision.regla inválida.')
    if (ia != null && (![...REVISADO, 'dudoso'].includes(ia.sugerida) || !numero(ia.confianza, 0, 1))) e.push('revision.ia inválida.')
    revision = { ia: ia ? { sugerida: ia.sugerida, confianza: ia.confianza } : null, regla: regla ?? null, confirmada }
  }
  return resultado(e, { id: c.id, kg: c.kg ?? null, revision })
}

export function validarEntrega(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (!numero(c.kgRecibido, 0, 5000)) e.push('kgRecibido debe estar entre 0 y 5000.')
  if (!numero(c.kgRechazado, 0, 5000)) e.push('kgRechazado debe estar entre 0 y 5000.')
  return resultado(e, { id: c.id, kgRecibido: c.kgRecibido, kgRechazado: c.kgRechazado })
}

const TIPOS_REPORTE = ['contenedor-lleno', 'basural', 'no-paso']

// Reporte de un vecino. La posición se guarda redondeada (~10 m) y la nota es opcional y corta.
export function validarReporte(c) {
  const e = []
  if (!c || typeof c !== 'object') return resultado(['Cuerpo vacío.'])
  if (!ID.test(c.id ?? '')) e.push('id inválido.')
  if (!TIPOS_REPORTE.includes(c.tipo)) e.push(`tipo debe ser ${TIPOS_REPORTE.join(', ')}.`)
  if (!numero(c.lat, -23, -9) || !numero(c.lng, -70, -57)) e.push('La ubicación debe estar en Bolivia.')
  if (c.nota != null && (typeof c.nota !== 'string' || c.nota.length > 200)) e.push('La nota admite hasta 200 caracteres.')
  const redondear = (v) => Math.round(v * 1e4) / 1e4
  return resultado(e, { id: c.id, tipo: c.tipo, lat: redondear(c.lat), lng: redondear(c.lng), nota: c.nota?.trim() || null })
}
