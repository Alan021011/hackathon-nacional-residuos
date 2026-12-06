import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { useContenedores } from '../datos/useContenedores.js'
import { planificar, CAPACIDAD_CAMION_KG } from '../lib/rutaRecojo.js'
import { duracion, enMomento, prepararRecorrido } from '../lib/animarRuta.js'
import { camionSvg } from '../map/camion.js'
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

// Contenedores que la simulación deja vacíos para llenarlos tocando la etiqueta NFC.
const PARA_NFC = ['REST-001', 'REST-002']
const km1 = (n) => `${(Math.round(n * 10) / 10).toLocaleString(locale())} km`

const iconoCamion = (haciaOeste) =>
  L.divIcon({
    className: 'camion-ruta',
    iconSize: [64, 44],
    iconAnchor: [32, 38],
    html: `<div style="transform:scaleX(${haciaOeste ? -1 : 1})">${camionSvg('#0b6b3a')}</div>`,
  })

function MapaContenedores({ contenedores, centro, ruta, vuelta, onAvance }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const capas = useRef(new Map())
  const cuantos = useRef(0)
  const trazo = useRef(null)
  const camion = useRef(null)
  const avisar = useRef(onAvance)
  avisar.current = onAvance

  useEffect(() => {
    mapa.current = L.map(caja.current, { zoomControl: true, attributionControl: true }).setView([-17.391, -66.156], 14)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap · ' + t('Calles: OSRM'),
    }).addTo(mapa.current)
    return () => mapa.current.remove()
  }, [])

  // Centro de compostaje: donde empieza y termina la ruta.
  useEffect(() => {
    if (!centro) return undefined
    const m = L.marker([centro.lat, centro.lng], {
      icon: L.divIcon({ className: 'centro-icono', iconSize: [26, 26], iconAnchor: [13, 13], html: '<span>C</span>' }),
      zIndexOffset: 500,
    })
      .bindTooltip(t('Centro de compostaje'), { permanent: true, direction: 'bottom', className: 'etiqueta-bote etiqueta-centro', offset: [0, 10] })
      .addTo(mapa.current)
    return () => m.remove()
  }, [centro])

  useEffect(() => {
    const orden = new Map((ruta?.plan.paradas ?? []).map((p, i) => [p.id, i + 1]))
    for (const c of contenedores) {
      const [texto, color] = ESTADO[c.estado]
      const radio = c.tipo === 'mercado' ? 14 : 10
      let capa = capas.current.get(c.id)
      if (!capa) {
        capa = L.circleMarker([c.lat, c.lng], { weight: 3, fillOpacity: 0.85 }).addTo(mapa.current)
        capas.current.set(c.id, capa)
      }
      capa.setStyle({ color: '#fff', fillColor: color, radius: radio })
      // El nombre (REST-001…) siempre visible; si está en la ruta, con su número de parada.
      const n = orden.get(c.id)
      capa.unbindTooltip()
      capa.bindTooltip(n ? `${n} · ${c.id}` : c.id, {
        permanent: true, direction: 'right', offset: [radio, 0], className: `etiqueta-bote${n ? ' en-ruta' : ''}`,
      })
      capa.bindPopup(`<b>${c.id}</b> · ${t(c.nombre)}<br>${Math.round(Math.min(c.nivel, 1) * 100)}% · ${kg(c.peso)} · ${t(texto)}`)
    }
    if (contenedores.length && contenedores.length !== cuantos.current) {
      cuantos.current = contenedores.length
      const puntos = contenedores.map((c) => [c.lat, c.lng])
      if (centro) puntos.push([centro.lat, centro.lng])
      mapa.current.fitBounds(L.latLngBounds(puntos).pad(0.12))
    }
  }, [contenedores, centro, ruta])

  // Línea de la ruta: blanca debajo y verde encima; punteada si no hubo trazado por calles.
  useEffect(() => {
    trazo.current?.remove()
    trazo.current = null
    if (!ruta) return
    const recta = ruta.trazado.fuente !== 'osrm'
    const borde = L.polyline(ruta.trazado.linea, { color: '#fff', weight: 9, opacity: 0.95, lineCap: 'round', lineJoin: 'round', interactive: false })
    const linea = L.polyline(ruta.trazado.linea, { color: '#0b6b3a', weight: 5, opacity: 0.95, dashArray: recta ? '8 8' : null, lineJoin: 'round', interactive: false })
    trazo.current = L.layerGroup([borde, linea]).addTo(mapa.current)
    // Debajo de los contenedores, con el borde blanco debajo de la línea verde.
    linea.bringToBack()
    borde.bringToBack()
    mapa.current.fitBounds(L.latLngBounds(ruta.trazado.linea).pad(0.1))
  }, [ruta])

  // El camión recorre la ruta: arranca cada vez que cambia "vuelta".
  useEffect(() => {
    camion.current?.remove()
    camion.current = null
    if (!ruta || !vuelta) return undefined
    const r = ruta.recorrido
    const total = duracion(r)
    const inicio = performance.now()
    let atendidas = -1
    let oeste = null
    let cuadro = 0
    const marcador = L.marker([r.linea[0][0], r.linea[0][1]], { icon: iconoCamion(false), zIndexOffset: 1000, interactive: false }).addTo(mapa.current)
    camion.current = marcador
    const paso = (ahora) => {
      const ms = ahora - inicio
      const p = enMomento(r, ms)
      marcador.setLatLng([p.lat, p.lng])
      const haciaOeste = p.rumbo < 0
      if (haciaOeste !== oeste) { oeste = haciaOeste; marcador.setIcon(iconoCamion(haciaOeste)) }
      if (p.atendidas !== atendidas || p.fin) { atendidas = p.atendidas; avisar.current?.({ atendidas, fin: p.fin }) }
      if (ms < total) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [ruta, vuelta])

  return <div ref={caja} className="panel-mapa" aria-label={t('Mapa de contenedores')} />
}

export default function VistaContenedores() {
  useIdioma()
  const { panel, error, depositar, recoger, reiniciar } = useContenedores()
  const [reiniciado, setReiniciado] = useState(false)
  const [fallo, setFallo] = useState('')
  const [llenado, setLlenado] = useState(null)
  const [ruta, setRuta] = useState(null)
  const [paso, setPaso] = useState('') // '' | 'calculando' | 'andando' | 'terminada' | 'registrando' | 'registrada'
  const [atendidas, setAtendidas] = useState(0)
  const [vuelta, setVuelta] = useState(0)
  const accion = (p) => p.then(() => setFallo('')).catch((e) => setFallo(e.message))

  async function llenar() {
    try {
      const r = await fetch('/api/demo/llenar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ excluir: PARA_NFC }),
      })
      if (!r.ok) throw new Error('No se pudo simular el llenado.')
      setLlenado(await r.json())
      setFallo('')
    } catch (e) {
      setFallo(e.message)
    }
  }

  // Ruta: el planificador elige qué contenedores entran en el camión y en qué orden; el servidor traza las calles.
  async function crearRuta() {
    const esperando = panel.contenedores.filter((c) => c.alerta && c.peso > 0)
    if (!esperando.length) return
    setPaso('calculando')
    const plan = planificar(panel.centro, esperando)
    const puntos = [panel.centro, ...plan.paradas, panel.centro].map(({ lat, lng }) => ({ lat, lng }))
    const trazado = await fetch('/api/rutas/trazar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ puntos }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) ?? { linea: puntos.map((p) => [p.lat, p.lng]), fuente: 'recta', km: null, minutos: null }
    setRuta({ plan, trazado, recorrido: prepararRecorrido(trazado.linea, plan.paradas), creada: new Date().toISOString() })
    setAtendidas(0)
    setPaso('andando')
    setVuelta((v) => v + 1)
  }

  function verCamion() {
    setAtendidas(0)
    setPaso('andando')
    setVuelta((v) => v + 1)
  }

  // Al terminar el recorrido, se registran los recojos de verdad (vacía los contenedores y cierra sus alertas).
  async function registrarRecojos() {
    setPaso('registrando')
    try {
      for (const p of ruta.plan.paradas) {
        const ahora = panel.contenedores.find((c) => c.id === p.id)
        if (ahora?.peso > 0) await recoger(p.id)
      }
      setPaso('registrada')
      setFallo('')
    } catch (e) {
      setPaso('terminada')
      setFallo(e.message)
    }
  }

  function avance({ atendidas: n, fin }) {
    setAtendidas(n)
    if (fin) setPaso((v) => (v === 'andando' ? 'terminada' : v))
  }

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
  const enRuta = new Map((ruta?.plan.paradas ?? []).map((p, i) => [p.id, i + 1]))
  const nuevasAlertas = ruta ? contenedores.filter((c) => c.alerta && !enRuta.has(c.id)).length : 0
  const kmRuta = ruta ? (ruta.trazado.km ?? ruta.plan.km) : 0
  const ahorro = ruta && ruta.plan.kmUnoPorUno > 0 ? Math.max(0, Math.round((1 - ruta.plan.km / ruta.plan.kmUnoPorUno) * 100)) : 0

  return (
    <main className="vista panel-ciclo">
      <h2>{t('Contenedores en vivo')}</h2>
      <p className="nota-simulacion">
        <b>{t('Simulación del sensor.')}</b> {t('Todavía no hay celda de carga: cada toque de la etiqueta NFC del bote registra un depósito con un peso fijo. Las ubicaciones son de ejemplo. Lo demás (alertas, estado y recojo) es real.')}
      </p>
      {(error || fallo) && <p className="alerta" role="alert">{t(fallo || error)}</p>}

      <div className="panel-acciones">
        <section aria-labelledby="titulo-simular">
          <h3 id="titulo-simular">{t('Simulación de llenado')}</h3>
          <p>{t('Llena los contenedores de ejemplo a distintos niveles. {a} y {b} quedan vacíos para llenarlos con la etiqueta NFC.', { a: PARA_NFC[0], b: PARA_NFC[1] })}</p>
          <button type="button" onClick={llenar}>{t('Llenar contenedores de ejemplo')}</button>
          {llenado && (
            <p role="status" className="panel-estado">
              {llenado.llenados.length === 0
                ? t('Ya estaban llenos: no se sumó nada.')
                : t('Se llenaron {n} contenedores; {a} pidieron recojo.', { n: llenado.llenados.length, a: llenado.alertas.length })}
            </p>
          )}
        </section>
        <section aria-labelledby="titulo-ruta">
          <h3 id="titulo-ruta">{t('Ruta de recojo')}</h3>
          <p>{t(listos === 1 ? '{n} contenedor pide recojo.' : '{n} contenedores piden recojo.', { n: listos })} {t('La IA arma el recorrido más corto desde el centro de compostaje y de vuelta.')}</p>
          <button type="button" className="principal" disabled={!listos || paso === 'calculando' || paso === 'registrando'} onClick={crearRuta}>
            {t(paso === 'calculando' ? 'Calculando la ruta…' : ruta ? 'Crear la ruta de nuevo' : 'Crear ruta con IA')}
          </button>
          {!listos && <p className="panel-estado">{t('Ningún contenedor pidió recojo todavía.')}</p>}
          {nuevasAlertas > 0 && paso !== 'calculando' && (
            <p className="panel-estado">{t('Hay {n} contenedores nuevos esperando: crea la ruta de nuevo.', { n: nuevasAlertas })}</p>
          )}
        </section>
      </div>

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
          <MapaContenedores contenedores={contenedores} centro={panel.centro} ruta={ruta} vuelta={vuelta} onAvance={avance} />
          {ruta && (
            <section className="ruta-ia" aria-labelledby="titulo-ruta-creada">
              <div className="ruta-ia-cabeza">
                <h3 id="titulo-ruta-creada">{t('Ruta creada a las {h}', { h: hora(ruta.creada) })}</h3>
                <p role="status" aria-live="polite">
                  {paso === 'andando' && t('El camión está en camino: {a} de {b} paradas atendidas…', { a: atendidas, b: ruta.plan.paradas.length })}
                  {paso === 'terminada' && t('El camión volvió al centro de compostaje.')}
                  {paso === 'registrando' && t('Registrando recojos…')}
                  {paso === 'registrada' && t('Recojos registrados: los contenedores quedaron vacíos.')}
                </p>
              </div>
              <dl className="ruta-ia-cifras">
                <div><dt>{t('Paradas')}</dt><dd>{ruta.plan.paradas.length}</dd></div>
                <div><dt>{t('Recorrido')}</dt><dd>{km1(kmRuta)}</dd></div>
                <div><dt>{t('Carga estimada')}</dt><dd>{kg(ruta.plan.kgEstimados)}</dd></div>
                <div><dt>{t('Menos km que ir uno por uno')}</dt><dd>{ahorro}%</dd></div>
              </dl>
              <ol className="ruta-ia-paradas">
                <li>{t('Sale del centro de compostaje')}</li>
                {ruta.plan.paradas.map((p, i) => (
                  <li key={p.id} data-hecho={i < atendidas || undefined}>
                    <b>{p.id}</b> · {t(p.nombre)} · {kg(p.peso)}
                  </li>
                ))}
                <li>{t('Vuelve al centro de compostaje')}{ruta.trazado.minutos ? ` · ${t('unos {n} min de manejo', { n: ruta.trazado.minutos })}` : ''}</li>
              </ol>
              {ruta.plan.esperan.length > 0 && (
                <p className="panel-estado">
                  {t('No entran en este viaje (camión de {n} kg):', { n: CAPACIDAD_CAMION_KG })} {ruta.plan.esperan.map((p) => p.id).join(', ')}
                </p>
              )}
              <div className="contenedor-acciones">
                <button type="button" onClick={verCamion} disabled={paso === 'andando' || paso === 'registrando'}>{t('Ver el camión otra vez')}</button>
                <button type="button" className="principal" onClick={registrarRecojos} disabled={paso !== 'terminada'}>
                  {t('Registrar estos recojos')}
                </button>
              </div>
              <p className="ruta-ia-nota">
                {t('Cómo decide: la IA de rutas prueba órdenes de visita y se queda con el más corto (vecino más cercano y mejora 2-opt), primero los más llenos si no caben todos. Es una búsqueda, no un modelo de lenguaje.')}{' '}
                {ruta.trazado.fuente === 'osrm'
                  ? t('Las calles salen de OSRM (OpenStreetMap).')
                  : t('Sin conexión con OSRM: se dibujan líneas rectas y los km son estimados.')}
              </p>
            </section>
          )}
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
                  <span>{c.id}{enRuta.has(c.id) && <em className="parada-num">{t('Parada {n}', { n: enRuta.get(c.id) })}</em>}</span>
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
