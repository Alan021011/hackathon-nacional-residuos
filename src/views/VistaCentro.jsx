import { useState } from 'react'
import { useContenedores } from '../datos/useContenedores.js'
import { DESTINOS } from '../data/valorizacion.js'
import Icono from '../components/Icono.jsx'
import './contenedores.css'
import { locale, t, useIdioma } from '../i18n/idioma.js'

const kg = (n) => `${(Math.round(n * 10) / 10).toLocaleString(locale())} kg`
const hora = (iso) => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

// El BioCentro pesa lo que llega y separa lo que no sirve (rechazo).
export default function VistaCentro() {
  useIdioma()
  const { panel, error, entregar } = useContenedores()
  const [recibido, setRecibido] = useState('')
  const [rechazado, setRechazado] = useState('0')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!panel) return <main className="vista"><p className="vacio">{t(error || 'Cargando…')}</p></main>

  const pendientes = panel.recojos.filter((r) => !r.entrega)
  const nombres = Object.fromEntries(panel.contenedores.map((c) => [c.id, c.nombre]))

  async function confirmar(e) {
    e.preventDefault()
    const a = Number((recibido || String(panel.carga.kg)).replace(',', '.'))
    const b = Number(rechazado.replace(',', '.'))
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return setMensaje(t('Revisa los kg.'))
    setEnviando(true)
    try {
      await entregar({ kgRecibido: a, kgRechazado: b })
      setMensaje(t('Entrega registrada: {a} aceptados y {b} rechazados.', { a: kg(a), b: kg(b) }))
      setRecibido('')
      setRechazado('0')
    } catch (er) {
      setMensaje(t(er.message))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="vista panel-ciclo">
      <h2>{t(panel.centro.nombre)}</h2>
      <p className="nota-simulacion">
        {t('El BioCentro pesa la carga al llegar y separa lo que no sirve. Lo aceptado se convierte en abono, energía, alimento animal y otros productos; eso tarda semanas, así que todavía no se cuenta como aprovechado. El centro es de ejemplo.')}
      </p>
      {mensaje && <p className="aviso-ok" role="status">{mensaje}</p>}

      <div className="panel-cuerpo">
        <section className="tarjeta">
          <h3 className="oscuro">{t('Carga que llega')}</h3>
          {pendientes.length === 0 ? (
            <p>{t('No hay carga pendiente.')}</p>
          ) : (
            <>
              <ul className="alertas-lista">
                {pendientes.map((r) => (
                  <li key={r.id} className={r.revision?.confirmada === 'contaminado' ? 'abierta' : ''}>
                    <b>{r.contenedor}</b> · {t(nombres[r.contenedor])} · {kg(r.kg)} · {hora(r.creado)}
                    {r.revision && ` · ${t(r.revision.confirmada === 'contaminado' ? 'contaminado según el operador' : 'limpio')}`}
                  </li>
                ))}
              </ul>
              <form className="entrega" onSubmit={confirmar}>
                <label>
                  {t('Kg aceptados para valorizar')}
                  <input inputMode="decimal" placeholder={String(panel.carga.kg)} value={recibido} onChange={(e) => setRecibido(e.target.value)} />
                </label>
                <label>
                  {t('Kg rechazados (plástico, otros)')}
                  <input inputMode="decimal" value={rechazado} onChange={(e) => setRechazado(e.target.value)} />
                </label>
                <button type="submit" className="subir" disabled={enviando}>{t('Confirmar recepción')}</button>
              </form>
            </>
          )}
        </section>

        <section className="tarjeta">
          <h3 className="oscuro">{t('Entregas recibidas')}</h3>
          {panel.entregas.length === 0 ? (
            <p>{t('Todavía no llegó ninguna.')}</p>
          ) : (
            <ul className="alertas-lista">
              {panel.entregas.map((x) => (
                <li key={x.id}>{hora(x.creada)} · {t('{kg} aceptados', { kg: kg(x.kgRecibido) })} · {t('{kg} rechazados', { kg: kg(x.kgRechazado) })}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="valorizacion" aria-labelledby="titulo-valor">
        <h3 id="titulo-valor">{t('En qué se convierte lo que llega')}</h3>
        <p>
          {t('Reparto de ejemplo de los {kg} aceptados hasta ahora. Cada centro real tendrá sus propias proporciones.', { kg: kg(panel.totales.recibidoKg) })}
        </p>
        <ul>
          {DESTINOS.map((d) => (
            <li key={d.id}>
              <span className="valor-icono"><Icono nombre={d.icono} tam={22} /></span>
              <div>
                <b>{t(d.nombre)}</b>
                <small>{t(d.como)}</small>
                <small className="valor-producto">{t(d.producto)}</small>
              </div>
              <span className="valor-kg">
                {kg(panel.totales.recibidoKg * d.parte)}
                <i style={{ width: `${d.parte * 100}%` }} />
                <em>{Math.round(d.parte * 100)}%</em>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
