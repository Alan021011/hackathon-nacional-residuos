import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { km } from '../lib/rutaRecojo.js'
import { useContenedores } from '../datos/useContenedores.js'
import { DESTINOS, LUGARES_DESTINO } from '../data/valorizacion.js'
import Icono from '../components/Icono.jsx'
import './contenedores.css'
import { locale, t, useIdioma } from '../i18n/idioma.js'

const kg = (n) => `${(Math.round(n * 10) / 10).toLocaleString(locale())} kg`
const hora = (iso) => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

// Mapa del BioCentro y de los lugares a donde lleva cada cosa. Una línea punteada une el centro con cada destino.
function MapaDestinos({ centro, elegido, onElegir }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const marcas = useRef(new Map())
  const elegir = useRef(onElegir)
  elegir.current = onElegir

  useEffect(() => {
    const m = L.map(caja.current, { scrollWheelZoom: false })
    mapa.current = m
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    L.marker([centro.lat, centro.lng], {
      icon: L.divIcon({ className: 'centro-icono', iconSize: [30, 30], iconAnchor: [15, 15], html: '<span>C</span>' }),
      zIndexOffset: 800,
    })
      .bindTooltip(t('BioCentro'), { permanent: true, direction: 'bottom', offset: [0, 12], className: 'etiqueta-bote etiqueta-centro' })
      .addTo(m)
    for (const l of LUGARES_DESTINO) {
      L.polyline([[centro.lat, centro.lng], [l.lat, l.lng]], { color: l.color, weight: 3, opacity: 0.7, dashArray: '6 8', interactive: false }).addTo(m)
      const punto = L.circleMarker([l.lat, l.lng], { radius: 11, color: '#fff', weight: 3, fillColor: l.color, fillOpacity: 0.95 })
        .bindTooltip(t(l.nombre), { permanent: true, direction: 'right', offset: [12, 0], className: 'etiqueta-bote etiqueta-destino' })
        .bindPopup(`<b>${t(l.nombre)}</b><br>${t(l.tipo)}<br><small>${t(l.produce)}</small>`)
        .on('click', () => elegir.current(l.id))
        .addTo(m)
      marcas.current.set(l.id, punto)
    }
    m.fitBounds(L.latLngBounds([[centro.lat, centro.lng], ...LUGARES_DESTINO.map((l) => [l.lat, l.lng])]).pad(0.15))
    return () => m.remove()
  }, [centro])

  useEffect(() => {
    for (const [id, punto] of marcas.current) punto.setStyle({ radius: id === elegido ? 15 : 11 })
    const punto = marcas.current.get(elegido)
    if (punto) punto.openPopup()
  }, [elegido])

  return <div ref={caja} className="panel-mapa mapa-destinos" aria-label={t('Mapa de los lugares a donde llevamos los residuos')} />
}

// El BioCentro pesa lo que llega y separa lo que no sirve (rechazo).
export default function VistaCentro() {
  useIdioma()
  const { panel, error, entregar } = useContenedores()
  const [recibido, setRecibido] = useState('')
  const [rechazado, setRechazado] = useState('0')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [elegido, setElegido] = useState(null)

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

      <section className="destinos-lugares" aria-labelledby="titulo-lugares">
        <h3 id="titulo-lugares">{t('A dónde llevamos los residuos')}</h3>
        <p>{t('El BioCentro trata una parte y lleva el resto a empresas que lo transforman. Toca un lugar para verlo en el mapa.')}</p>
        <div className="destinos-cuerpo">
          <MapaDestinos centro={panel.centro} elegido={elegido} onElegir={setElegido} />
          <ul>
            {LUGARES_DESTINO.map((l) => (
              <li key={l.id} data-elegido={elegido === l.id || undefined} style={{ '--c': l.color }}>
                <button type="button" onClick={() => setElegido(l.id)} aria-pressed={elegido === l.id}>
                  <span className="destino-cabeza">
                    <i aria-hidden="true" />
                    <b>{t(l.nombre)}</b>
                    <em className={l.real ? 'dato-real' : 'dato-ejemplo'}>{t(l.real ? 'Real' : 'Ejemplo')}</em>
                  </span>
                  <small>{t(l.tipo)} · {t('a unos {n} km', { n: (Math.round(km(panel.centro, l) * 10) / 10).toLocaleString(locale()) })} · {t(l.frecuencia)}</small>
                </button>
                <dl>
                  <div><dt>{t('Llevamos')}</dt><dd>{t(l.llevamos)}</dd></div>
                  <div><dt>{t('Qué hace')}</dt><dd>{t(l.hace)}</dd></div>
                  <div><dt>{t('Qué produce')}</dt><dd>{t(l.produce)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </div>
        <p className="panel-estado">{t('Solo el relleno K’ara K’ara es un lugar real. Las empresas son de ejemplo hasta firmar acuerdos; las distancias son en línea recta × 1,3.')}</p>
      </section>
    </main>
  )
}
