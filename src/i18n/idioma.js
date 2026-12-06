// Idioma de la interfaz (español / inglés). El texto en español es la clave: si falta la traducción, se ve en español.
// Sin proveedor de React: un valor del módulo que se guarda en el navegador y avisa a quien lo usa.
import { useSyncExternalStore } from 'react'
import EN from './en.js'

const CLAVE = 'ciclo.idioma'
const IDIOMAS = ['es', 'en']

function inicial() {
  try {
    const guardado = localStorage.getItem(CLAVE)
    if (IDIOMAS.includes(guardado)) return guardado
  } catch {
    /* sin navegador (tests) */
  }
  return 'es'
}

let actual = inicial()
const oyentes = new Set()
const TITULO = 'CICLO · ¿Dónde va tu basura?'

// Idioma del documento y título de la pestaña (el título de una búsqueda lo pone la vista de inicio).
function aplicarAlDocumento() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = actual
  document.title = t(TITULO)
}
aplicarAlDocumento()

export const idioma = () => actual
export const locale = () => (actual === 'en' ? 'en-US' : 'es-BO')

export function cambiarIdioma(nuevo) {
  if (!IDIOMAS.includes(nuevo) || nuevo === actual) return
  actual = nuevo
  try {
    localStorage.setItem(CLAVE, nuevo)
  } catch {
    /* modo privado */
  }
  aplicarAlDocumento()
  for (const f of oyentes) f()
}

// Para que un componente se vuelva a dibujar al cambiar de idioma.
export function useIdioma() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => actual,
    () => 'es',
  )
}

// t('Llega en unos {n} min', { n: 5 }) → "Arrives in about 5 min" en inglés.
export function t(texto, vars) {
  let s = actual === 'en' ? (EN[texto] ?? texto) : texto
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
  return s
}

// Elige entre dos versiones de un dato (por ejemplo, listas largas que no conviene traducir frase por frase).
export const segun = (es, en) => (actual === 'en' ? en : es)
