import { useEffect, useState } from 'react'
import { useContenedores } from '../datos/useContenedores.js'
import { nuevoId } from '../datos/sincronizacion.js'
import './contenedores.css'

// Pantalla del "módulo del contenedor": el celular va debajo del bote, con la pantalla hacia arriba,
// y lo ilumina según cuánto tiene. Una etiqueta NFC pegada al bote abre /d/<id>: cada toque es un depósito.

const ruta = window.location.pathname.split('/').filter(Boolean)
export const esPaginaDeContenedor = ['d', 'contenedor'].includes(ruta[0]) && !!ruta[1]
const ID = decodeURIComponent(ruta[1] ?? '')
// El id del depósito se crea una vez por toque: si la página se recarga o el efecto corre dos veces, no se duplica.
const TOQUE = ruta[0] === 'd' ? nuevoId('nfc') : null
if (TOQUE) window.history.replaceState(null, '', `/contenedor/${encodeURIComponent(ID)}`)

const TEXTO = { normal: 'Con espacio', advertencia: 'Llenándose', listo: 'Listo para recoger' }

export default function VistaContenedor() {
  const { panel, error, depositar } = useContenedores()
  const [aviso, setAviso] = useState(TOQUE ? 'Registrando depósito…' : '')
  const c = panel?.contenedores.find((x) => x.id === ID)

  useEffect(() => {
    if (!TOQUE) return
    depositar(ID, { id: TOQUE, fuente: 'nfc-simulado' })
      .then((r) => setAviso(r.alerta ? 'Umbral alcanzado: se pidió el recojo' : `+${r.contenedor.kgPorDeposito} kg registrados`))
      .catch((e) => setAviso(e.message))
  }, [depositar])

  // Que la pantalla no se apague durante la demo (solo funciona con HTTPS o localhost).
  useEffect(() => {
    let candado
    const pedir = () => navigator.wakeLock?.request('screen').then((w) => { candado = w }).catch(() => {})
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => {
      document.removeEventListener('visibilitychange', pedir)
      candado?.release()
    }
  }, [])

  useEffect(() => {
    if (!aviso || aviso === 'Registrando depósito…') return
    const t = setTimeout(() => setAviso(''), 4000)
    return () => clearTimeout(t)
  }, [aviso])

  if (!panel) return <main className="modulo modulo-cargando"><p>{error || 'Conectando…'}</p></main>
  if (!c) return <main className="modulo modulo-cargando"><p>No existe el contenedor {ID}.</p></main>

  const pct = Math.round(Math.min(c.nivel, 1) * 100)
  return (
    <main
      className={`modulo modulo-${c.estado}`}
      style={{ '--nivel': `${Math.min(c.nivel, 1) * 100}%` }}
      onDoubleClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      <div className="modulo-relleno" aria-hidden="true" />
      <header>
        <b>{c.id}</b>
        <span>{c.nombre}</span>
      </header>
      <section className="modulo-centro" aria-live="polite">
        <strong>{pct}%</strong>
        <span>{c.peso.toLocaleString('es-BO')} de {c.capacidadKg} kg · {TEXTO[c.estado]}</span>
        {c.alerta && <em>Recojo pedido</em>}
      </section>
      {aviso && <p className="modulo-aviso" role="status">{aviso}</p>}
      <footer>
        <span>Simulación: cada toque NFC suma {c.kgPorDeposito} kg (reemplaza a la celda de carga).</span>
        {error && <span className="modulo-error">{error}</span>}
        <button type="button" onClick={() => depositar(c.id).catch((e) => setAviso(e.message))}>+{c.kgPorDeposito} kg</button>
      </footer>
    </main>
  )
}
