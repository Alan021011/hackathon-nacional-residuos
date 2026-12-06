import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import Icono from '../components/Icono.jsx'
import { useContenedores } from '../datos/useContenedores.js'
import { CAPAS, GUIA, LUGARES, RUTAS_SCZ, ZONAS_CBBA } from '../data/catalogo.js'
import { MODALIDAD, VERIFICACION, cercanos, distanciaTexto, metros, servicioEn, unir } from '../lib/servicios.js'
import { diasTexto, estadoRuta, llegada, prepararRuta } from '../lib/camiones.js'
import { nuevoId } from '../datos/sincronizacion.js'
import './inicio.css'

const EJEMPLOS = [
  { texto: 'CBA Santa Cruz', q: '-17.7841253, -63.1780744', nombre: 'CBA Santa Cruz (ejemplo)' },
  { texto: 'Plaza 14 de Septiembre, Cochabamba', q: '-17.3935, -66.1570', nombre: 'Plaza 14 de Septiembre (ejemplo)' },
]
const NOMBRE_MATERIAL = {
  organico: 'orgánicos', papel: 'papel y cartón', plastico: 'plástico', vidrio: 'vidrio', metal: 'metal', electronicos: 'electrónicos',
  pilas: 'pilas', aceite: 'aceite usado', voluminosos: 'poda, escombros y voluminosos', basura: 'basura común',
}
const capaDe = (id) => CAPAS.find((c) => c.id === id)
const RUTAS = RUTAS_SCZ.rutas.map(prepararRuta)
const REPORTE = { 'contenedor-lleno': 'Contenedor lleno', basural: 'Basural o acumulación', 'no-paso': 'El camión no pasó' }

// Reloj de la demo: la hora real o una hora elegida, opcionalmente acelerada para ver avanzar a los camiones.
const HORAS_DEMO = [
  { id: 'ahora', texto: 'Ahora' },
  { id: '1-09:30', texto: 'Lunes 09:30 (turno de día)' },
  { id: '1-20:15', texto: 'Lunes 20:15 (turno de noche)' },
]
function useReloj(modo, factor) {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const real = Date.now()
    let base = real
    if (modo !== 'ahora') {
      // "1-09:30": el próximo lunes (o hoy, si es lunes) a las 09:30.
      const [dia, hhmm] = modo.split('-')
      const [h, m] = hhmm.split(':').map(Number)
      const d = new Date()
      d.setDate(d.getDate() + ((Number(dia) - d.getDay() + 7) % 7))
      d.setHours(h, m, 0, 0)
      base = d.getTime()
    }
    const tic = () => setAhora(new Date(base + (Date.now() - real) * factor))
    tic()
    const id = setInterval(tic, factor > 1 ? 500 : 5000)
    return () => clearInterval(id)
  }, [modo, factor])
  return ahora
}

const textoLlegada = (l) =>
  l.tipo === 'en-camino' ? `En camino: llega en unos ${l.enMin} min (≈ ${l.hora})`
  : l.tipo === 'hoy' ? `Hoy a las ${l.hora} aprox.`
  : l.tipo === 'ya-paso' ? `Ya pasó hoy, cerca de las ${l.hora}`
  : `Próxima pasada: ${l.dia} a las ${l.hora} aprox.`
const ORDEN_LLEGADA = { 'en-camino': 0, hoy: 1, 'ya-paso': 2, proximo: 3 }

function Etiqueta({ nivel }) {
  const v = VERIFICACION[nivel] ?? VERIFICACION['sin-datos']
  return <span className={`sello sello-${nivel}`} title={v.ayuda}>{v.texto}</span>
}

function Fuente({ fuente, fecha }) {
  if (!fuente) return null
  return <p className="fuente">Fuente: {fuente}{fecha ? ` · actualizado ${fecha}` : ''}</p>
}

// Lugares de la red CICLO: contenedores inteligentes con su nivel en vivo y el centro de compostaje de la demo.
function lugaresCiclo(panel) {
  if (!panel) return []
  return [
    ...panel.contenedores.map((c) => ({
      id: `ciclo-${c.id}`, tipo: 'ciclo', nombre: `${c.id} · ${c.nombre}`, lat: c.lat, lng: c.lng, recibe: ['organico'],
      nivel: c.nivel, estado: c.estado, alerta: !!c.alerta, referencia: c.lugar,
      fuente: 'Red CICLO (demo: el peso se simula con NFC)', verificacion: 'ciclo',
    })),
    {
      id: 'ciclo-centro', tipo: 'compost', nombre: panel.centro.nombre, lat: panel.centro.lat, lng: panel.centro.lng, recibe: ['organico'],
      referencia: 'Destino de la ruta CICLO en la demo.', fuente: 'Demo CICLO', verificacion: 'ejemplo',
    },
  ]
}

function popup(l) {
  const capa = capaDe(l.tipo)
  const recibe = l.recibe?.length ? `<br><b>Recibe:</b> ${l.recibe.map((m) => NOMBRE_MATERIAL[m] ?? m).join(', ')}` : ''
  const nivel = l.nivel != null ? `<br><b>Nivel:</b> ${Math.round(Math.min(l.nivel, 1) * 100)}%${l.alerta ? ' · recojo pedido' : ''}` : ''
  const horario = l.horario ? `<br><b>Horario:</b> ${l.horario}` : ''
  const ref = l.referencia ? `<br>${l.referencia}` : ''
  const v = VERIFICACION[l.verificacion]?.texto ?? ''
  const div = document.createElement('div')
  div.className = 'popup-ciclo'
  div.innerHTML = `<small>${capa?.nombre ?? ''}</small><br><b class="popup-nombre"></b>${ref}${recibe}${nivel}${horario}<br><span class="popup-sello">${v}</span> <span class="popup-fuente"></span>`
  div.querySelector('.popup-nombre').textContent = l.nombre
  div.querySelector('.popup-fuente').textContent = l.fuente ?? ''
  return div
}

function MapaPublico({ lugares, punto, capas, foco, camiones }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const grupo = useRef(null)
  const grupoRutas = useRef(null)
  const marcasCamion = useRef(new Map())
  const marcaPunto = useRef(null)
  const marcadores = useRef(new Map())

  useEffect(() => {
    mapa.current = L.map(caja.current, { scrollWheelZoom: false, zoomControl: true }).setView([-17.6, -64.6], 7)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa.current)
    grupoRutas.current = L.layerGroup().addTo(mapa.current)
    grupo.current = L.layerGroup().addTo(mapa.current)
    return () => mapa.current.remove()
  }, [])

  // Recorridos de ejemplo: línea continua si el camión está trabajando, punteada si no.
  const activas = camiones.map((c) => c.ruta.id).join(',')
  useEffect(() => {
    grupoRutas.current.clearLayers()
    if (!capas.has('camion')) return
    for (const r of RUTAS) {
      const trabajando = activas.split(',').includes(r.id)
      L.polyline(r.linea.map(([lng, lat]) => [lat, lng]), {
        color: r.color, weight: trabajando ? 4 : 3, opacity: trabajando ? 0.85 : 0.45, dashArray: trabajando ? null : '6 8',
      })
        .bindTooltip(`${r.id} · ${r.nombre} · ${diasTexto(r.dias)} ${r.inicio}–${r.fin} (ejemplo)`, { sticky: true })
        .addTo(grupoRutas.current)
    }
  }, [capas, activas])

  // Camiones simulados: se mueven sin redibujar el resto del mapa.
  useEffect(() => {
    const vivos = new Set()
    if (capas.has('camion')) {
      for (const c of camiones) {
        vivos.add(c.ruta.id)
        const pos = [c.lngLat[1], c.lngLat[0]]
        let m = marcasCamion.current.get(c.ruta.id)
        if (!m) {
          m = L.marker(pos, {
            icon: L.divIcon({
              className: 'cm-camion',
              html: `<span style="background:${c.ruta.color}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h12v11H2zM14 10h4l4 4v3h-8M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg></span><small>${c.ruta.id}</small>`,
              iconSize: [44, 44],
            }),
            title: `Camión ${c.ruta.id} (simulado)`,
            zIndexOffset: 500,
          }).bindPopup(`<div class="popup-ciclo"><small>Camión simulado</small><br><b>${c.ruta.id} · ${c.ruta.nombre}</b><br>${c.ruta.vehiculo}<br>${diasTexto(c.ruta.dias)}, ${c.ruta.inicio} a ${c.ruta.fin}<br><span class="popup-sello">Simulado</span> <span class="popup-fuente">La posición se calcula con el horario; no es GPS.</span></div>`)
          m.addTo(mapa.current)
          marcasCamion.current.set(c.ruta.id, m)
        } else m.setLatLng(pos)
      }
    }
    for (const [id, m] of marcasCamion.current) {
      if (vivos.has(id)) continue
      m.remove()
      marcasCamion.current.delete(id)
    }
  }, [camiones, capas])

  useEffect(() => {
    grupo.current.clearLayers()
    marcadores.current.clear()
    for (const l of lugares) {
      if (l.lat == null || !capas.has(l.tipo)) continue
      const color = capaDe(l.tipo)?.color ?? '#475569'
      const icono =
        l.tipo === 'ciclo'
          ? L.divIcon({
              className: `cm-pin-ciclo cm-pin-ciclo-${l.estado}`,
              html: `<span>${Math.round(Math.min(l.nivel ?? 0, 1) * 100)}%</span>`,
              iconSize: [40, 40],
            })
          : L.divIcon({ className: 'cm-pin', html: `<i style="background:${color}"></i>`, iconSize: [22, 22] })
      const m = L.marker([l.lat, l.lng], { icon: icono, title: l.nombre, keyboard: true, riseOnHover: true }).bindPopup(() => popup(l))
      m.addTo(grupo.current)
      marcadores.current.set(l.id, m)
    }
  }, [lugares, capas])

  useEffect(() => {
    marcaPunto.current?.remove()
    if (!punto) return
    marcaPunto.current = L.marker([punto.lat, punto.lng], {
      icon: L.divIcon({ className: 'cm-pin-yo', html: '<i></i>', iconSize: [26, 26] }),
      title: 'Tu ubicación',
      zIndexOffset: 1000,
    })
      .bindTooltip('Aquí', { permanent: false })
      .addTo(mapa.current)
    mapa.current.flyTo([punto.lat, punto.lng], 14, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.8 })
  }, [punto])

  useEffect(() => {
    if (!foco) return
    const m = marcadores.current.get(foco.id)
    if (m) {
      mapa.current.flyTo(m.getLatLng(), 16, { duration: 0.6 })
      setTimeout(() => m.openPopup(), 650)
    }
  }, [foco])

  return <div ref={caja} className="mapa-publico" role="region" aria-label="Mapa de servicios de residuos" />
}

function ListaCercanos({ titulo, lugares, vacio, alEnfocar }) {
  return (
    <div className="tarjeta-zona">
      <h4>{titulo}</h4>
      {lugares.length === 0 ? (
        <p className="tenue">{vacio}</p>
      ) : (
        <ul className="cercanos">
          {lugares.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => alEnfocar(l)}>
                <span className="punto-color" style={{ background: capaDe(l.tipo)?.color }} aria-hidden="true" />
                <span className="cercano-texto">
                  <b>{l.nombre}</b>
                  <small>
                    {distanciaTexto(l.distancia)}
                    {l.nivel != null && ` · ${Math.round(Math.min(l.nivel, 1) * 100)}% lleno`}
                    {l.recibe?.length > 0 && l.nivel == null && ` · ${l.recibe.map((m) => NOMBRE_MATERIAL[m] ?? m).join(', ')}`}
                  </small>
                </span>
                <Etiqueta nivel={l.verificacion} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function VistaInicio({ ir }) {
  const { panel } = useContenedores()
  const [consulta, setConsulta] = useState('')
  const [punto, setPunto] = useState(null)
  const [opciones, setOpciones] = useState([])
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const [enLinea, setEnLinea] = useState([])
  const [avisoOsm, setAvisoOsm] = useState('')
  const [capas, setCapas] = useState(() => new Set(CAPAS.map((c) => c.id)))
  const [material, setMaterial] = useState(null)
  const [foco, setFoco] = useState(null)
  const resultados = useRef(null)
  const [modoHora, setModoHora] = useState('ahora')
  const [rapido, setRapido] = useState(false)
  const ahora = useReloj(modoHora, rapido ? 30 : 1)
  const [reportes, setReportes] = useState([])
  const [tipoReporte, setTipoReporte] = useState(null)
  const [notaReporte, setNotaReporte] = useState('')
  const [avisoReporte, setAvisoReporte] = useState('')

  useEffect(() => {
    fetch('/api/reportes').then((r) => r.json()).then((j) => setReportes(j.reportes)).catch(() => {})
    const fuente = new EventSource('/api/eventos')
    fuente.addEventListener('reporte', (e) => {
      const r = JSON.parse(e.data)
      setReportes((antes) => (antes.some((x) => x.id === r.id) ? antes : [r, ...antes]))
    })
    return () => fuente.close()
  }, [])

  const camiones = useMemo(() => RUTAS.map((r) => ({ ruta: r, ...estadoRuta(r, ahora) })).filter((c) => c.activa), [ahora])
  const llegadas = useMemo(
    () => (punto ? RUTAS.map((r) => llegada(r, punto, ahora)).filter(Boolean).sort((a, b) => ORDEN_LLEGADA[a.tipo] - ORDEN_LLEGADA[b.tipo] || (a.enMin ?? 0) - (b.enMin ?? 0)) : []),
    [punto, ahora],
  )
  const camionesCerca = useMemo(
    () => (punto ? camiones.map((c) => ({ ...c, distancia: metros(punto, { lat: c.lngLat[1], lng: c.lngLat[0] }) })).filter((c) => c.distancia < 6000).sort((a, b) => a.distancia - b.distancia).slice(0, 3) : []),
    [punto, camiones],
  )
  const lugaresReporte = useMemo(
    () => reportes.map((r) => ({
      id: `rep-${r.id}`, tipo: 'reporte', nombre: REPORTE[r.tipo] ?? 'Reporte', lat: r.lat, lng: r.lng, referencia: r.nota,
      horario: null, fuente: `Reporte de un vecino · ${new Date(r.creado ?? Date.now()).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}`,
      verificacion: 'sin-verificar',
    })),
    [reportes],
  )

  async function enviarReporte() {
    if (!punto || !tipoReporte) return
    try {
      const r = await fetch('/api/reportes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: nuevoId('rep'), tipo: tipoReporte, lat: punto.lat, lng: punto.lng, nota: notaReporte || null }),
      })
      const json = await r.json()
      if (!r.ok) throw new Error(json.errores?.join(' ') || json.error)
      setReportes((antes) => (antes.some((x) => x.id === json.id) ? antes : [{ ...json, creado: new Date().toISOString() }, ...antes]))
      setAvisoReporte('Gracias. Tu reporte quedó en el mapa como "sin verificar" hasta que alguien lo revise.')
      setTipoReporte(null)
      setNotaReporte('')
    } catch (e) {
      setAvisoReporte(e.message || 'No se pudo enviar el reporte.')
    }
  }

  const lugares = useMemo(() => [...unir(lugaresCiclo(panel), LUGARES, enLinea), ...lugaresReporte], [panel, enLinea, lugaresReporte])
  const servicio = useMemo(() => (punto ? servicioEn(punto, { zonasCbba: ZONAS_CBBA }) : null), [punto])
  const contenedoresCerca = useMemo(() => (punto ? cercanos(punto, lugares, { tipos: ['ciclo', 'contenedor'], max: 3, radioM: 3000 }) : []), [punto, lugares])
  const reciclajeCerca = useMemo(() => (punto ? cercanos(punto, lugares, { tipos: ['reciclaje', 'punto-limpio', 'compost'], max: 4 }).filter((l) => !l.soloPrograma) : []), [punto, lugares])
  const sinUbicacion = useMemo(() => LUGARES.filter((l) => l.lat == null && !l.soloPrograma && servicio?.municipio === 'Santa Cruz de la Sierra'), [servicio])
  const guia = GUIA.find((g) => g.id === material)
  const guiaCerca = useMemo(() => (guia && punto ? cercanos(punto, lugares, { ...guia.busca, max: 2, radioM: 15000 }).filter((l) => !l.soloPrograma) : []), [guia, punto, lugares])
  const rutaCiclo = panel?.contenedores.filter((c) => c.alerta) ?? []

  async function elegir(p, via) {
    setPunto({ ...p, via })
    setOpciones([])
    setError('')
    setAvisoOsm('')
    requestAnimationFrame(() => resultados.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }))
    try {
      const r = await fetch(`/api/mapas/cerca?lat=${p.lat}&lng=${p.lng}`)
      const json = await r.json()
      if (!r.ok) setAvisoOsm(json.error)
      setEnLinea((antes) => unir(antes, json.lugares.map((l) => ({ ...l, fecha: 'consultado hoy' }))))
    } catch {
      setAvisoOsm('Sin conexión con OpenStreetMap: se muestran solo los puntos guardados.')
    }
  }

  async function buscar(texto = consulta, nombre) {
    const q = texto.trim()
    if (!q) return setError('Escribe una dirección, pega un enlace de Google Maps o usa tu ubicación.')
    setBuscando(true)
    setError('')
    try {
      const r = await fetch(`/api/mapas/ubicar?q=${encodeURIComponent(q)}`)
      const json = await r.json()
      if (!r.ok) throw new Error(json.error || json.errores?.join(' '))
      if (!json.resultados.length) setError('No encontramos ese lugar. Prueba con el barrio y la ciudad, o pega un enlace de Google Maps.')
      else if (json.resultados.length === 1 || json.via !== 'busqueda') elegir({ ...json.resultados[0], nombre: nombre ?? json.resultados[0].nombre }, json.via)
      else setOpciones(json.resultados)
    } catch (e) {
      setError(e.message || 'No se pudo buscar. Revisa tu conexión.')
    } finally {
      setBuscando(false)
    }
  }

  function usarUbicacion() {
    if (!window.isSecureContext || !navigator.geolocation) {
      return setError('Este navegador solo comparte la ubicación en sitios seguros (https). Pega un enlace de Google Maps o escribe tu dirección.')
    }
    setBuscando(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false)
        elegir({ lat: pos.coords.latitude, lng: pos.coords.longitude, nombre: 'Tu ubicación actual' }, 'gps')
      },
      () => {
        setBuscando(false)
        setError('No pudimos leer tu ubicación. Revisa el permiso o escribe tu dirección.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  function alternarCapa(id) {
    setCapas((antes) => {
      const nuevo = new Set(antes)
      if (nuevo.has(id)) nuevo.delete(id)
      else nuevo.add(id)
      return nuevo
    })
  }

  function enfocar(l) {
    setCapas((antes) => new Set([...antes, l.tipo]))
    setFoco({ id: l.id, cuando: Date.now() })
    document.getElementById('mapa-publico')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => {
    if (!punto) document.title = 'CICLO · ¿Dónde va tu basura?'
  }, [punto])

  const t = panel?.totales

  return (
    <main className="inicio">
      <section className="heroe" aria-labelledby="titulo-heroe">
        <div className="heroe-texto">
          <p className="antetitulo"><Icono nombre="hoja" tam={16} /> CICLO MAPS</p>
          <h1 id="titulo-heroe">Gestionar mejor la basura empieza en tu barrio</h1>
          <p className="bajada">Busca tu zona y mira cuándo pasa el recojo, dónde están los contenedores y dónde llevar lo que se puede aprovechar.</p>
          <form className="buscador" onSubmit={(e) => { e.preventDefault(); buscar() }} role="search">
            <label htmlFor="consulta">Tu ubicación</label>
            <div className="buscador-fila">
              <input
                id="consulta"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                placeholder="Barrio y ciudad, enlace de Google Maps o coordenadas"
                autoComplete="street-address"
                aria-describedby="consulta-ayuda"
              />
              <button type="submit" className="boton-primario" disabled={buscando}>
                {buscando ? 'Buscando…' : 'Buscar'}
              </button>
            </div>
            <p id="consulta-ayuda" className="ayuda">
              Ejemplo: «Equipetrol, Santa Cruz» o un enlace que empiece con maps.app.goo.gl. No guardamos tu ubicación.
            </p>
            <div className="buscador-acciones">
              <button type="button" className="boton-secundario" onClick={usarUbicacion} disabled={buscando}>
                <Icono nombre="mapa" /> Usar mi ubicación
              </button>
              {EJEMPLOS.map((e) => (
                <button key={e.q} type="button" className="chip" onClick={() => { setConsulta(e.q); buscar(e.q, e.nombre) }}>
                  Probar: {e.texto}
                </button>
              ))}
            </div>
            {error && <p className="error-campo" role="alert">{error}</p>}
            {opciones.length > 0 && (
              <ul className="opciones" aria-label="Elige el lugar">
                {opciones.map((o) => (
                  <li key={`${o.lat},${o.lng}`}>
                    <button type="button" onClick={() => elegir(o, 'busqueda')}>{o.nombre}</button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
        <ul className="heroe-puntos" aria-label="Qué encuentras">
          <li><Icono nombre="recoleccion" tam={22} /><span><b>Días y horario</b> del recojo en tu zona, con su fuente</span></li>
          <li><Icono nombre="bote" tam={22} /><span><b>Contenedores</b> cercanos y su nivel, si son de CICLO</span></li>
          <li><Icono nombre="ahorro" tam={22} /><span><b>Dónde reciclar</b> cada material</span></li>
        </ul>
      </section>

      <section ref={resultados} className="zona" aria-live="polite" aria-labelledby="titulo-zona">
        <div className="zona-columna">
          {!punto ? (
            <div className="tarjeta-zona invitacion">
              <h2 id="titulo-zona">Tu zona</h2>
              <p>Busca una dirección para ver el servicio de recolección, los contenedores y los puntos de reciclaje cercanos. Hoy tenemos datos de <b>Santa Cruz de la Sierra</b> y <b>Cochabamba</b>.</p>
            </div>
          ) : (
            <>
              <div className="tarjeta-zona servicio">
                <p className="antetitulo">{punto.nombre}</p>
                <h2 id="titulo-zona">{servicio.zona ?? 'Zona sin datos'}{servicio.municipio ? ` · ${servicio.municipio}` : ''}</h2>
                <div className="servicio-encabezado">
                  <h3><Icono nombre="recoleccion" /> Recolección</h3>
                  <Etiqueta nivel={servicio.verificacion} />
                </div>
                {servicio.modalidad && <p>{MODALIDAD[servicio.modalidad]}</p>}
                {servicio.opciones.length > 0 && (
                  <ul className="horarios">
                    {servicio.opciones.map((o) => (
                      <li key={`${o.distritos}-${o.dias}`}>
                        {o.distritos && <small>{o.distritos}</small>}
                        <b>{o.dias}</b>
                        <span>{o.ventana}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {servicio.estimado && <p className="tenue">{servicio.estimado}</p>}
                <p className="nota-dato">{servicio.nota}</p>
                <Fuente fuente={servicio.fuente} fecha={servicio.fecha} />
              </div>

              <div className="tarjeta-zona">
                <div className="servicio-encabezado">
                  <h4><Icono nombre="camion" /> Camiones que pasan por aquí</h4>
                  <Etiqueta nivel="simulado" />
                </div>
                {llegadas.length === 0 ? (
                  <p className="tenue">Ninguna ruta de ejemplo pasa a menos de 450 m de este punto.</p>
                ) : (
                  <ul className="llegadas">
                    {llegadas.slice(0, 3).map((l) => (
                      <li key={l.ruta.id} className={`llegada-${l.tipo}`}>
                        <span className="ruta-color" style={{ background: l.ruta.color }} aria-hidden="true" />
                        <span>
                          <b>{textoLlegada(l)}</b>
                          <small>
                            {l.ruta.id} · {l.ruta.nombre} · {l.ruta.vehiculo} · {diasTexto(l.ruta.dias)}, {l.ruta.inicio} a {l.ruta.fin}
                            {l.ruta.modalidad === 'contenedores' ? ' · vacía contenedores comunitarios' : ''}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {camionesCerca.length > 0 && (
                  <p className="tenue">
                    Trabajando cerca ahora: {camionesCerca.map((c) => `${c.ruta.id} a ${distanciaTexto(c.distancia)}`).join(' · ')}.
                  </p>
                )}
                <p className="nota-dato">
                  Rutas, días y horarios <b>de ejemplo</b> para la demo. La posición del camión se calcula con su horario: no es GPS.
                  Con un convenio con el operador, aquí se vería su posición real.
                </p>
              </div>

              <ListaCercanos titulo="Contenedores cerca" lugares={contenedoresCerca} alEnfocar={enfocar} vacio="No tenemos contenedores registrados a menos de 3 km. Si conoces uno, se puede agregar en OpenStreetMap." />
              <ListaCercanos titulo="Dónde reciclar cerca" lugares={reciclajeCerca} alEnfocar={enfocar} vacio="No tenemos puntos de reciclaje registrados cerca." />
              {sinUbicacion.length > 0 && (
                <details className="tarjeta-zona">
                  <summary>Servicios oficiales sin ubicación exacta ({sinUbicacion.length})</summary>
                  <ul className="sin-ubicacion">
                    {sinUbicacion.map((l) => (
                      <li key={l.id}><b>{l.nombre}</b> · {l.referencia}{l.horario ? ` · ${l.horario}` : ''}</li>
                    ))}
                  </ul>
                  <Fuente fuente="EMACRUZ" fecha="2026-12" />
                </details>
              )}
              <div className="tarjeta-zona">
                <h4><Icono nombre="reclamo" /> ¿Algún problema aquí?</h4>
                <div className="reporte-opciones" role="group" aria-label="Tipo de problema">
                  {Object.entries(REPORTE).map(([id, texto]) => (
                    <button key={id} type="button" className="chip" aria-pressed={tipoReporte === id} onClick={() => { setTipoReporte(id); setAvisoReporte('') }}>
                      {texto}
                    </button>
                  ))}
                </div>
                {tipoReporte && (
                  <form className="reporte-form" onSubmit={(e) => { e.preventDefault(); enviarReporte() }}>
                    <label htmlFor="nota-reporte">Detalle (opcional)</label>
                    <input id="nota-reporte" maxLength={200} value={notaReporte} onChange={(e) => setNotaReporte(e.target.value)} placeholder="Ej.: desborda desde ayer" />
                    <button type="submit" className="boton-primario">Enviar reporte</button>
                  </form>
                )}
                {avisoReporte && <p className="ayuda" role="status">{avisoReporte}</p>}
                <p className="ayuda">Se guarda la ubicación de la búsqueda, sin datos personales.</p>
              </div>
              {avisoOsm && <p className="nota-dato">{avisoOsm}</p>}
            </>
          )}
        </div>

        <div className="zona-mapa" id="mapa-publico">
          <div className="reloj" role="group" aria-label="Hora de la demo">
            <label htmlFor="hora-demo">Hora de la demo</label>
            <select id="hora-demo" value={modoHora} onChange={(e) => setModoHora(e.target.value)}>
              {HORAS_DEMO.map((h) => <option key={h.id} value={h.id}>{h.texto}</option>)}
            </select>
            <label className="capa">
              <input type="checkbox" checked={rapido} onChange={(e) => setRapido(e.target.checked)} /> Acelerar ×30
            </label>
            <span className="reloj-hora" aria-live="off">
              {ahora.toLocaleDateString('es-BO', { weekday: 'long' })} {ahora.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })} · {camiones.length} {camiones.length === 1 ? 'camión' : 'camiones'} en servicio
            </span>
          </div>
          <fieldset className="capas">
            <legend>Capas del mapa</legend>
            {CAPAS.map((c) => (
              <label key={c.id} className="capa" title={c.ayuda}>
                <input type="checkbox" checked={capas.has(c.id)} onChange={() => alternarCapa(c.id)} />
                <span className="punto-color" style={{ background: c.color }} aria-hidden="true" />
                {c.nombre}
              </label>
            ))}
          </fieldset>
          <MapaPublico lugares={lugares} punto={punto} capas={capas} foco={foco} camiones={camiones} />
          <p className="ayuda">Toca un punto para ver qué recibe, su horario y de dónde sale el dato.</p>
        </div>
      </section>

      <section className="seccion" aria-labelledby="titulo-guia">
        <p className="antetitulo">Aprende a separar</p>
        <h2 id="titulo-guia">¿Qué hago con…?</h2>
        <div className="guia-chips" role="group" aria-label="Elige un residuo">
          {GUIA.map((g) => (
            <button key={g.id} type="button" className="chip-grande" aria-pressed={material === g.id} onClick={() => setMaterial(material === g.id ? null : g.id)}>
              <Icono nombre={g.icono} tam={20} /> {g.nombre}
            </button>
          ))}
        </div>
        {guia && (
          <div className="guia-respuesta" aria-live="polite">
            <h3>{guia.nombre}</h3>
            <p><b>Cómo prepararlo:</b> {guia.como}</p>
            {!punto ? (
              <p className="tenue">Busca tu zona arriba para ver el punto compatible más cercano.</p>
            ) : guiaCerca.length ? (
              <ul className="cercanos">
                {guiaCerca.map((l) => (
                  <li key={l.id}>
                    <button type="button" onClick={() => enfocar(l)}>
                      <span className="punto-color" style={{ background: capaDe(l.tipo)?.color }} aria-hidden="true" />
                      <span className="cercano-texto"><b>{l.nombre}</b><small>{distanciaTexto(l.distancia)} · ver en el mapa</small></span>
                      <Etiqueta nivel={l.verificacion} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nota-dato">{guia.sino ?? 'No tenemos un punto registrado para este material cerca de tu zona.'}</p>
            )}
          </div>
        )}
        <ol className="pasos-separar">
          <li><b>Orgánico aparte</b><span>Restos de comida y cáscaras en un recipiente propio. Es la mitad de lo que botamos.</span></li>
          <li><b>Secos limpios</b><span>Papel, cartón, botellas y latas, vacíos y secos. Así valen más.</span></li>
          <li><b>Lo peligroso, nunca a la basura</b><span>Pilas, aparatos y aceite van a puntos especiales.</span></li>
        </ol>
      </section>

      <section className="seccion seccion-oscura" aria-labelledby="titulo-como">
        <p className="antetitulo">Así funciona CICLO</p>
        <h2 id="titulo-como">De tu contenedor al compost, sin llamadas ni planillas</h2>
        <ol className="flujo">
          <li><Icono nombre="sensor" tam={26} /><b>El contenedor mide</b><span>Mercados y restaurantes depositan sus orgánicos. El contenedor registra cuánto se llena.</span></li>
          <li><Icono nombre="alerta" tam={26} /><b>Pide su recojo</b><span>Al llegar al 80%, CICLO crea una sola alerta y lo marca en el mapa.</span></li>
          <li><Icono nombre="ruta" tam={26} /><b>Una ruta para todos</b><span>Junta los contenedores que esperan en un solo recorrido, no un viaje por cada uno.</span></li>
          <li><Icono nombre="hoja" tam={26} /><b>Llega al compost</b><span>El operador revisa con una foto, pesa lo retirado y el centro confirma lo que recibe.</span></li>
        </ol>
        <div className="flujo-acciones">
          <button type="button" className="boton-primario" onClick={() => ir('contenedores')}>Ver el tablero en vivo</button>
          <a className="boton-secundario claro" href="/contenedor/REST-001" target="_blank" rel="noreferrer">Abrir la pantalla de un contenedor</a>
        </div>
      </section>

      <section className="seccion dos-columnas" aria-labelledby="titulo-negocios">
        <div>
          <p className="antetitulo">Para mercados y restaurantes</p>
          <h2 id="titulo-negocios">Tu basura orgánica, recogida cuando hace falta</h2>
          <p>Instalamos un contenedor que avisa solo cuando está lleno. Nadie tiene que llamar ni usar una app. A cambio, tus orgánicos no terminan en el botadero.</p>
          <p className="tenue">Estamos armando el piloto con 2 a 3 restaurantes y un sector de mercado.</p>
        </div>
        {t && (
          <div className="impacto" aria-labelledby="titulo-impacto">
            <h3 id="titulo-impacto">Lo que mide la demo, en vivo</h3>
            <dl>
              <div><dt>Contenedores conectados</dt><dd>{panel.contenedores.length}</dd></div>
              <div><dt>Kg depositados</dt><dd>{Math.round(t.depositadoKg)}</dd></div>
              <div><dt>Kg recogidos</dt><dd>{Math.round(t.recogidoKg)}</dd></div>
              <div><dt>Kg recibidos para compost</dt><dd>{Math.round(t.recibidoKg)}</dd></div>
            </dl>
            <p className="ayuda">Son datos de la demostración (el peso se simula con NFC), no resultados de un piloto.</p>
          </div>
        )}
      </section>

      <section className="seccion" aria-labelledby="titulo-datos">
        <p className="antetitulo">Datos honestos</p>
        <h2 id="titulo-datos">Cada dato dice de dónde viene</h2>
        <ul className="leyenda-datos">
          {['oficial', 'provisional', 'aproximada', 'comunitario', 'ciclo', 'ejemplo', 'simulado', 'sin-verificar', 'sin-datos'].map((v) => (
            <li key={v}><Etiqueta nivel={v} /><span>{VERIFICACION[v].ayuda}</span></li>
          ))}
        </ul>
        <p className="fuente">
          Fuentes: OpenStreetMap (ODbL), EMACRUZ (puntos limpios y programa de orgánicos), Gobierno Autónomo Municipal de Santa Cruz
          (frecuencias del 9 de julio de 2026) y la red CICLO. Las direcciones se buscan con Nominatim. Tu ubicación no se guarda.
        </p>
      </section>
    </main>
  )
}
