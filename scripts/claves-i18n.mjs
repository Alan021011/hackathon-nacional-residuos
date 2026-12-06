// Junta los textos que la interfaz traduce con t(): los escritos en el código y los que vienen de los datos.
// Lo usa el test de traducciones (src/i18n/en.test.js) y sirve para ver qué falta: node scripts/claves-i18n.mjs
import { readFileSync } from 'node:fs'
import { CAPAS, GUIA, RUTAS_SCZ, LUGARES } from '../src/data/catalogo.js'
import { MODALIDAD, VERIFICACION, servicioEn } from '../src/lib/servicios.js'
import { CONTENEDORES_DEMO, CENTRO_DEMO } from '../server/contenedores.js'
import { TIPO_REPORTE } from '../src/gestion/useReportes.js'
import { DESTINOS, LUGARES_DESTINO } from '../src/data/valorizacion.js'

const ARCHIVOS = [
  'src/App.jsx', 'src/views/VistaInicio.jsx', 'src/views/VistaLanding.jsx', 'src/views/VistaDatos.jsx', 'src/views/VistaContenedor.jsx', 'src/views/VistaContenedores.jsx',
  'src/views/VistaOperador.jsx', 'src/views/VistaCentro.jsx', 'src/components/EvaluacionContaminacion.jsx', 'src/map/MapaPublico3d.jsx', 'src/components/EstadoConexion.jsx',
  'src/gestion/PanelGestion.jsx', 'src/components/SiFalla.jsx', 'src/gestion/ResumenGestion.jsx', 'src/gestion/ReportesVecinos.jsx',
]
const raiz = new URL('../', import.meta.url)

export function clavesDelCodigo() {
  const claves = new Set()
  for (const a of ARCHIVOS) {
    const s = readFileSync(new URL(a, raiz), 'utf8')
    for (const m of s.matchAll(/\bt\(\s*'([^']*)'/g)) claves.add(m[1])
    // t(cond ? 'a' : 'b')
    for (const m of s.matchAll(/\bt\([^()]*?\?\s*'([^']*)'\s*:\s*'([^']*)'/g)) { claves.add(m[1]); claves.add(m[2]) }
  }
  return claves
}

// Textos de datos que se muestran con t(variable).
export function clavesDeDatos() {
  const c = new Set()
  const add = (v) => v && c.add(v)
  for (const v of Object.values(VERIFICACION)) { add(v.texto); add(v.ayuda) }
  Object.values(MODALIDAD).forEach(add)
  for (const k of CAPAS) { add(k.nombre); add(k.ayuda) }
  for (const g of GUIA) { add(g.nombre); add(g.como); add(g.sino) }
  for (const r of RUTAS_SCZ.rutas) { add(r.nombre); add(r.vehiculo) }
  for (const x of CONTENEDORES_DEMO) { add(x.nombre); add(x.lugar) }
  add(CENTRO_DEMO.nombre)
  Object.values(TIPO_REPORTE).forEach(add)
  for (const d of DESTINOS) { add(d.nombre); add(d.como); add(d.producto) }
  for (const l of LUGARES_DESTINO) for (const k of ['nombre', 'tipo', 'frecuencia', 'llevamos', 'hace', 'produce']) add(l[k])
  // Secciones del panel de gestión: [id, ícono, 'Nombre', 'Qué se ve'].
  const panel = readFileSync(new URL('src/gestion/PanelGestion.jsx', raiz), 'utf8')
  for (const m of panel.matchAll(/\['[a-z]+', '[a-z]+', '([^']+)', '([^']*)'\]/g)) { add(m[1]); add(m[2]) }
  for (const m of panel.matchAll(/\['[a-z]+', '([^']+)'\],/g)) add(m[1])
  // Página de entrada: listas de funciones, pasos, beneficios y datos honestos (['ícono', 'Título', 'Texto', ...]).
  const landing = readFileSync(new URL('src/views/VistaLanding.jsx', raiz), 'utf8')
  for (const m of landing.matchAll(/\['[a-z]+', '([^']+)', '([^']+)'(?:, '([^']+)')?/g)) { add(m[1]); add(m[2]); add(m[3]) }
  for (const m of landing.matchAll(/\['[a-z]+', '([^']+)', \[([^\]]+)\]\]/g)) { add(m[1]); for (const x of m[2].matchAll(/'([^']+)'/g)) add(x[1]) }
  for (const m of landing.matchAll(/\[('[A-Z][^']+'), '[a-z]+'\]/g)) add(m[1].slice(1, -1))
  // Indicadores y pasos del resumen: ['tono', 'ícono', 'Nombre', ...].
  const resumen = readFileSync(new URL('src/gestion/ResumenGestion.jsx', raiz), 'utf8')
  for (const m of resumen.matchAll(/\['[a-z]+', '[a-z]+', '([^']+)'/g)) add(m[1])
  for (const m of resumen.matchAll(/\['[a-z]+', '([A-ZÁÉÍÓÚ][^']+)', [a-z.]+, '[a-z]+'\]/g)) add(m[1])
  // Servicio por zona en Santa Cruz: un punto por anillo.
  for (const km of [0.5, 1.6, 3, 6]) {
    const s = servicioEn({ lat: -17.7833 + km / 110.6, lng: -63.1821 })
    for (const k of ['zona', 'estimado', 'nota', 'fuente']) add(s[k])
    for (const o of s.opciones) { add(o.distritos); add(o.dias); add(o.ventana) }
  }
  const sin = servicioEn({ lat: -16.5, lng: -68.15 })
  add(sin.nota)
  // Lugares propios (no los de OpenStreetMap, que son nombres propios).
  for (const l of LUGARES.filter((x) => x.fuente !== 'OpenStreetMap')) { add(l.nombre); add(l.referencia); add(l.horario); add(l.fuente) }
  // Mensajes de error del servidor que se muestran tal cual.
  for (const a of ['server/app.js']) {
    const s = readFileSync(new URL(a, raiz), 'utf8')
    for (const m of s.matchAll(/error: '([^']+)'/g)) add(m[1])
  }
  return c
}

if (process.argv[1]?.endsWith('claves-i18n.mjs')) {
  const { default: EN } = await import('../src/i18n/en.js').catch(() => ({ default: {} }))
  const todas = [...clavesDelCodigo(), ...clavesDeDatos()]
  const faltan = [...new Set(todas)].filter((k) => !(k in EN))
  console.log(JSON.stringify(faltan, null, 1))
  console.error(`${faltan.length} sin traducir de ${new Set(todas).size}`)
}
