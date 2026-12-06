import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { useContenedores } from '../datos/useContenedores.js'
import './contenedores.css'
import { locale, t, useIdioma } from '../i18n/idioma.js'

const ESTADO = {
  normal: ['Con espacio', '#12a150'],
  advertencia: ['Llenándose', '#e0a100'],
  listo: ['Listo para recoger', '#d92d20'],
}
const kg = (n) => `${(Math.round(n * 10) / 10).toLocaleString(locale())} kg`
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—')

// Dirección que deben abrir las etiquetas NFC: la de la red local (no la de redes virtuales como 192.168.56.x).
function direccionParaNfc(direcciones = []) {
  const local = window.location.hostname
  if (local !== 'localhost' && local !== '127.0.0.1') return window.location.origin
  return direcciones.find((d) => !d.includes('//192.168.56.')) ?? direcciones[0] ?? window.location.origin
}

function MapaContenedores({ contenedores }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const capas = useRef(new Map())

  useEffect(() => {
    mapa.current = L.map(caja.current, { zoomControl: true, attributionControl: true }).setView([-17.391, -66.156], 14)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(mapa.current)
    return () => mapa.current.remove()
  }, [])

  useEffect(() => {
    for (const c of contenedores) {
      const [texto, color] = ESTADO[c.estado]
      const radio = c.tipo === 'mercado' ? 14 : 10
      let capa = capas.current.get(c.id)
      if (!capa) {
        capa = L.circleMarker([c.lat, c.lng], { weight: 3, fillOpacity: 0.85 }).addTo(mapa.current)
        capas.current.set(c.id, capa)
      }
      capa.setStyle({ color: '#fff', fillColor: color, radius: radio })
      capa.bindTooltip(`<b>${c.id}</b> · ${Math.round(Math.min(c.nivel, 1) * 100)}% · ${kg(c.peso)}<br>${t(texto)}`, { direction: 'top' })
    }
    if (contenedores.length) mapa.current.fitBounds(L.latLngBounds(contenedores.map((c) => [c.lat, c.lng])).pad(0.3))
  }, [contenedores])

  return <div ref={caja} className="panel-mapa" aria-label={t('Mapa de contenedores')} />
}

export default function VistaContenedores() {
  useIdioma()
  const { panel, error, depositar, recoger, reiniciar } = useContenedores()
  const [reiniciado, setReiniciado] = useState(false)
  const [fallo, setFallo] = useState('')
  const accion = (p) => p.then(() => setFallo('')).catch((e) => setFallo(e.message))

  if (!panel) return <main className="vista"><p>{t(error || 'Cargando contenedores…')}</p></main>

  const { contenedores, alertas, totales } = panel
  const nombres = Object.fromEntries(contenedores.map((c) => [c.id, c.nombre]))
  const base = direccionParaNfc(panel.direcciones)
  const enContenedores = contenedores.reduce((s, c) => s + c.peso, 0)
  const listos = contenedores.filter((c) => c.alerta).length
  // Fotos revisadas: lo que confirmó la persona es la referencia para contar aciertos de la IA y de la regla.
  const revisadas = (panel.recojos ?? []).filter((r) => r.revision)
  const aciertosIa = revisadas.filter((r) => r.revision.ia?.sugerida === r.revision.confirmada).length
  const dudosasIa = revisadas.filter((r) => r.revision.ia?.sugerida === 'dudoso').length
  const aciertosRegla = revisadas.filter((r) => r.revision.regla === r.revision.confirmada).length
  const contaminadas = revisadas.filter((r) => r.revision.confirmada === 'contaminado').length

  return (
    <main className="vista panel-ciclo">
      <h2>{t('Contenedores en vivo')}</h2>
      <p className="nota-simulacion">
        <b>{t('Simulación del sensor.')}</b> {t('Todavía no hay celda de carga: cada toque de la etiqueta NFC del bote registra un depósito con un peso fijo. Las ubicaciones son de ejemplo. Lo demás (alertas, estado y recojo) es real.')}
      </p>
      {(error || fallo) && <p className="alerta" role="alert">{t(fallo || error)}</p>}

      <div className="panel-cifras">
        <div><b>{contenedores.length}</b><span>{t('contenedores')}</span></div>
        <div><b>{listos}</b><span>{t('esperan recojo')}</span></div>
        <div><b>{kg(enContenedores)}</b><span>{t('en los contenedores ahora')}</span></div>
        <div><b>{kg(totales.depositadoKg)}</b><span>{t(totales.depositos === 1 ? 'depositados ({n} depósito)' : 'depositados ({n} depósitos)', { n: totales.depositos })}</span></div>
        <div><b>{kg(totales.recogidoKg)}</b><span>{t(totales.recojos === 1 ? 'recogidos ({n} recojo)' : 'recogidos ({n} recojos)', { n: totales.recojos })}</span></div>
        <div><b>{kg(totales.recibidoKg)}</b><span>{t('recibidos en el centro para compost')}</span></div>
        <div><b>{kg(totales.rechazadoKg)}</b><span>{t('rechazados en el centro')}</span></div>
      </div>

      <div className="panel-cuerpo">
        <div>
          <MapaContenedores contenedores={contenedores} />
          <section className="revision-ia">
            <h3>{t('Fotos revisadas al recoger')}</h3>
            {revisadas.length === 0 ? (
              <p>{t('Todavía no hay fotos. El operador saca una en cada recojo.')}</p>
            ) : (
              <p>
                {t(revisadas.length === 1 ? '{n} foto · {c} con contaminación según el operador.' : '{n} fotos · {c} con contaminación según el operador.', { n: revisadas.length, c: contaminadas })} {t('La IA coincidió en')}{' '}
                <b>{t('{a} de {b}', { a: aciertosIa, b: revisadas.length })}</b> ({t(dudosasIa === 1 ? '{n} dudosa' : '{n} dudosas', { n: dudosasIa })}); {t('la regla sin IA, en')}{' '}
                <b>{t('{a} de {b}', { a: aciertosRegla, b: revisadas.length })}</b>. {t('Es el conteo de esta demo, no la evaluación con fotos etiquetadas (esa está en la pestaña Datos e IA).')}
              </p>
            )}
          </section>
          <h3>{t('Alertas de recojo')}</h3>
          {alertas.length === 0 ? (
            <p className="vacio">{t('Ningún contenedor llegó todavía a su umbral.')}</p>
          ) : (
            <ul className="alertas-lista">
              {alertas.map((a) => (
                <li key={a.id} className={a.atendida ? '' : 'abierta'}>
                  <b>{a.contenedor}</b> · {t(nombres[a.contenedor])} {t('llegó a {kg} a las {h}', { kg: kg(a.peso), h: hora(a.creada) })}
                  {a.atendida ? ` · ${t('recogido a las {h}', { h: hora(a.atendida) })}` : ` · ${t('esperando recojo')}`}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="contenedores">
          {contenedores.map((c) => {
            const [texto] = ESTADO[c.estado]
            const enlace = `${base}/d/${c.id}`
            return (
              <article key={c.id} className={`contenedor contenedor-${c.estado}`}>
                <h4>
                  <span>{c.id}</span>
                  <span className="etiqueta-estado">{t(c.alerta ? 'Recojo pedido' : texto)}</span>
                </h4>
                <small>{t(c.nombre)} · {t(c.lugar)} · {t(c.tipo === 'mercado' ? 'contenedor grande' : 'contenedor pequeño')}</small>
                <div className="barra-nivel" title={t('Umbral de recojo: {n}%', { n: Math.round(c.umbral * 100) })}>
                  <i style={{ width: `${Math.min(c.nivel, 1) * 100}%` }} />
                  <u style={{ left: `${c.umbral * 100}%` }} />
                </div>
                <div>
                  <b>{kg(c.peso)}</b> {t('de {n} kg', { n: c.capacidadKg })} ({Math.round(c.nivel * 100)}%) · {t('última lectura')} {hora(c.actualizado)}
                </div>
                <div>{t('Etiqueta NFC:')} <span className="nfc-enlace">{enlace}</span></div>
                <div className="contenedor-acciones">
                  <button type="button" className="principal" disabled={c.peso === 0} onClick={() => accion(recoger(c.id))}>
                    {t('Marcar recogido')}
                  </button>
                  <button type="button" onClick={() => accion(depositar(c.id))}>{t('Simular +{n} kg', { n: c.kgPorDeposito })}</button>
                  <a href={`/contenedor/${c.id}`} target="_blank" rel="noreferrer">{t('Pantalla del bote')}</a>
                </div>
              </article>
            )
          })}
        </div>
      </div>
      <section className="reinicio-demo" aria-labelledby="titulo-reinicio">
        <h3 id="titulo-reinicio">{t('Preparar la demo')}</h3>
        <p>{t('Vacía los contenedores y borra depósitos, alertas, recojos, entregas y reportes de vecinos. Úsalo antes de presentar.')}</p>
        <button
          type="button"
          className="boton-reinicio"
          onClick={() => {
            if (!window.confirm(t('¿Reiniciar la demo? Se borran todos los depósitos, recojos, entregas y reportes. No se puede deshacer.'))) return
            accion(reiniciar().then(() => setReiniciado(true)))
          }}
        >
          {t('Reiniciar la demo')}
        </button>
        {reiniciado && <p role="status">{t('Listo: la demo quedó en cero.')}</p>}
      </section>
    </main>
  )
}
