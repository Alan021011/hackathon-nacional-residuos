import { cambiarIdioma, useIdioma } from '../i18n/idioma.js'

// Dos botones, ES y EN. Cada uno dice su idioma en ese idioma, para quien no lee el otro.
export default function SelectorIdioma({ className = '' }) {
  const idioma = useIdioma()
  return (
    <div className={`selector-idioma ${className}`} role="group" aria-label="Idioma / Language">
      <button type="button" lang="es" aria-pressed={idioma === 'es'} title="Español" onClick={() => cambiarIdioma('es')}>ES</button>
      <button type="button" lang="en" aria-pressed={idioma === 'en'} title="English" onClick={() => cambiarIdioma('en')}>EN</button>
    </div>
  )
}
