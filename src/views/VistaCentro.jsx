import { useState } from 'react'
import { useContenedores } from '../datos/useContenedores.js'
import './contenedores.css'

const kg = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-BO')} kg`
const hora = (iso) => new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })

// El centro de compostaje pesa lo que llega y separa lo que no sirve (rechazo).
export default function VistaCentro() {
  const { panel, error, entregar } = useContenedores()
  const [recibido, setRecibido] = useState('')
  const [rechazado, setRechazado] = useState('0')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!panel) return <main className="vista"><p className="vacio">{error || 'Cargando…'}</p></main>

  const pendientes = panel.recojos.filter((r) => !r.entrega)
  const nombres = Object.fromEntries(panel.contenedores.map((c) => [c.id, c.nombre]))

  async function confirmar(e) {
    e.preventDefault()
    const a = Number((recibido || String(panel.carga.kg)).replace(',', '.'))
    const b = Number(rechazado.replace(',', '.'))
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return setMensaje('Revisa los kg.')
    setEnviando(true)
    try {
      await entregar({ kgRecibido: a, kgRechazado: b })
      setMensaje(`Entrega registrada: ${kg(a)} aceptados y ${kg(b)} rechazados.`)
      setRecibido('')
      setRechazado('0')
    } catch (er) {
      setMensaje(er.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="vista panel-ciclo">
      <h2>{panel.centro.nombre}</h2>
      <p className="nota-simulacion">
        El centro pesa la carga al llegar y separa lo que no sirve para compost. Lo aceptado queda <b>recibido para
        tratamiento</b>: el compost tarda semanas, así que todavía no se cuenta como aprovechado. El centro es de ejemplo.
      </p>
      {mensaje && <p className="aviso-ok" role="status">{mensaje}</p>}

      <div className="panel-cuerpo">
        <section className="tarjeta">
          <h3 className="oscuro">Carga que llega</h3>
          {pendientes.length === 0 ? (
            <p>No hay carga pendiente.</p>
          ) : (
            <>
              <ul className="alertas-lista">
                {pendientes.map((r) => (
                  <li key={r.id} className={r.revision?.confirmada === 'contaminado' ? 'abierta' : ''}>
                    <b>{r.contenedor}</b> · {nombres[r.contenedor]} · {kg(r.kg)} · {hora(r.creado)}
                    {r.revision && ` · ${r.revision.confirmada === 'contaminado' ? 'contaminado según el operador' : 'limpio'}`}
                  </li>
                ))}
              </ul>
              <form className="entrega" onSubmit={confirmar}>
                <label>
                  Kg aceptados para compost
                  <input inputMode="decimal" placeholder={String(panel.carga.kg)} value={recibido} onChange={(e) => setRecibido(e.target.value)} />
                </label>
                <label>
                  Kg rechazados (plástico, otros)
                  <input inputMode="decimal" value={rechazado} onChange={(e) => setRechazado(e.target.value)} />
                </label>
                <button type="submit" className="subir" disabled={enviando}>Confirmar recepción</button>
              </form>
            </>
          )}
        </section>

        <section className="tarjeta">
          <h3 className="oscuro">Entregas recibidas</h3>
          {panel.entregas.length === 0 ? (
            <p>Todavía no llegó ninguna.</p>
          ) : (
            <ul className="alertas-lista">
              {panel.entregas.map((x) => (
                <li key={x.id}>{hora(x.creada)} · {kg(x.kgRecibido)} aceptados · {kg(x.kgRechazado)} rechazados</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
