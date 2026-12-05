import { useEffect, useRef, useState } from 'react'
import { Map as Mapa, Marker, Popup, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { dibujoCasa } from './casitas.js'
import { camionSvg } from './camion.js'
import { crearCapaCamiones } from './camiones3d.js'
import { TIPOS } from '../lib/lugares.js'

setWorkerUrl(workerUrl)

const INCLINADA = { pitch: 50, bearing: -17 }

// Relieve (altura del terreno) para que los camiones 3D suban y bajen: AWS Terrain Tiles, abiertos y sin clave.
const RELIEVE = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 14,
  attribution: 'Relieve: Mapzen/AWS Terrain Tiles',
}
const PLANA = { pitch: 0, bearing: 0 }

// Mapa vectorial claro (OpenFreeMap). Si no responde, se usan las imágenes de OpenStreetMap.
const VECTOR = 'https://tiles.openfreemap.org/styles/liberty'
const RESPALDO = {
  version: 8,
  sources: {
    calles: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© colaboradores de OpenStreetMap',
    },
  },
  layers: [
    { id: 'fondo', type: 'background', paint: { 'background-color': '#e9f1ee' } },
    { id: 'calles', type: 'raster', source: 'calles', paint: { 'raster-saturation': -0.65, 'raster-brightness-min': 0.18 } },
  ],
}

async function elegirEstilo() {
  try {
    const r = await fetch(VECTOR, { signal: AbortSignal.timeout(6000) })
    if (!r.ok) throw new Error(String(r.status))
    const estilo = await r.json()
    // Sin los íconos de comercios y sin edificios en relieve, para que se lean las rutas y nuestras tiendas.
    estilo.layers = estilo.layers.filter((l) => !/^poi|building-3d/.test(l.id))
    return estilo
  } catch (error) {
    console.warn('Mapa vectorial no disponible', error.message)
    return RESPALDO
  }
}

function elemento(clase, html = '') {
  const el = document.createElement('div')
  el.className = clase
  el.innerHTML = html
  return el
}

function texto(etiqueta, contenido) {
  const el = document.createElement(etiqueta)
  el.textContent = contenido
  return el
}

// Los datos vienen de mapas abiertos: se escriben como texto, nunca como HTML.
function ficha(l) {
  const el = elemento('mr-ficha')
  el.append(texto('small', TIPOS[l.tipo]), texto('strong', l.nombre))
  if (l.direccion) el.append(texto('p', l.direccion))
  el.append(texto('p', l.recibe.length ? `Recibe: ${l.recibe.join(', ')}` : 'Materiales: sin dato publicado'))
  if (l.horario) el.append(texto('p', `Horario: ${l.horario}`))
  el.append(texto('em', `Fuente: ${l.fuente}. Confirma en el lugar.`))
  return el
}

function marcaLugar(l) {
  const el = elemento(`mr-lugar ${l.tipo}`, dibujoCasa(l.tipo))
  if (l.tipo !== 'caja') el.append(texto('b', l.nombre.length > 24 ? `${l.nombre.slice(0, 23)}…` : l.nombre))
  el.title = `${TIPOS[l.tipo]}: ${l.nombre}`
  return el
}

// Ajusta la cámara midiendo en pantalla, para que ninguna ruta quede cortada al inclinar el mapa.
function encuadrar(m, puntos, vista) {
  const antes = { center: m.getCenter(), zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() }
  const { clientWidth: ancho, clientHeight: alto } = m.getContainer()
  const util = { x0: ancho > 600 ? 200 : 25, x1: ancho - 62, y0: 92, y1: alto - 46 }
  m.jumpTo({ center: puntos[0], zoom: 12.5, ...vista })
  for (let vuelta = 0; vuelta < 7; vuelta++) {
    const enPantalla = puntos.map((p) => m.project(p))
    const xs = enPantalla.map((p) => p.x)
    const ys = enPantalla.map((p) => p.y)
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const dx = (minX + maxX) / 2 - (util.x0 + util.x1) / 2
    const dy = (minY + maxY) / 2 - (util.y0 + util.y1) / 2
    m.jumpTo({ center: m.unproject([ancho / 2 + dx, alto / 2 + dy]) })
    const escala = Math.min((util.x1 - util.x0) / (maxX - minX || 1), (util.y1 - util.y0) / (maxY - minY || 1))
    m.jumpTo({ zoom: m.getZoom() + Math.log2(escala) * 0.7 })
  }
  const destino = { center: m.getCenter(), zoom: m.getZoom(), ...vista }
  m.jumpTo(antes)
  m.easeTo({ ...destino, duration: 900 })
}

export default function MapaRutas({ municipio, rutas, resaltadas, limite, lugares, inclinado, onInclinar }) {
  const marco = useRef(null)
  const caja = useRef(null)
  const mapa = useRef(null)
  const camiones = useRef({})
  const capa3d = useRef(null)
  const [con3d, setCon3d] = useState(false)
  const [listo, setListo] = useState(false)
  const [fallo, setFallo] = useState(false)
  const [vuelta, setVuelta] = useState(0)

  const marcadas = rutas.filter((r) => resaltadas.includes(r.id))
  // Cambia solo cuando cambian las paradas atendidas o los filtros, no con cada movimiento del camión.
  const firma = `${municipio.id}|${resaltadas.join()}|${rutas.map((r) => `${r.id}:${r.estado}:${r.hechas}`).join()}`

  useEffect(() => {
    let cancelado = false
    let observador
    elegirEstilo().then((style) => {
      if (cancelado) return
      try {
        const m = new Mapa({
          container: caja.current,
          style,
          center: [municipio.centro[1], municipio.centro[0]],
          zoom: 12.4,
          maxZoom: 17,
          attributionControl: { compact: true, customAttribution: 'Rutas: OSRM' },
          ...INCLINADA,
        })
        m.scrollZoom.disable()
        m.once('style.load', () => {
          const vacia = { type: 'FeatureCollection', features: [] }
          m.addSource('limite', { type: 'geojson', data: vacia })
          m.addSource('rutas', { type: 'geojson', data: vacia })
          m.addLayer({ id: 'limite', type: 'line', source: 'limite', paint: { 'line-color': '#4b7f68', 'line-width': 1.6, 'line-dasharray': [3, 2] } })
          const redondo = { 'line-cap': 'round', 'line-join': 'round' }
          m.addLayer({ id: 'otras', type: 'line', source: 'rutas', filter: ['!', ['get', 'marcada']], layout: redondo, paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-opacity': 0.25 } })
          m.addLayer({ id: 'borde', type: 'line', source: 'rutas', filter: ['get', 'marcada'], layout: redondo, paint: { 'line-color': '#ffffff', 'line-width': 7 } })
          m.addLayer({ id: 'marcadas', type: 'line', source: 'rutas', filter: ['get', 'marcada'], layout: redondo, paint: { 'line-color': ['get', 'color'], 'line-width': 3.8 } })
          try {
            m.addSource('relieve', RELIEVE)
            m.setTerrain({ source: 'relieve', exaggeration: 1.4 })
          } catch (error) {
            console.warn('Sin relieve', error)
          }
          // Si el modelo 3D no carga, se siguen viendo los camiones dibujados.
          capa3d.current = crearCapaCamiones({ alCargar: () => setCon3d(true), alFallar: () => setCon3d(false) })
          m.addLayer(capa3d.current)
          setListo(true)
        })
        mapa.current = m
        observador = new ResizeObserver(() => {
          m.resize()
          setVuelta((v) => v + 1)
        })
        observador.observe(caja.current)
      } catch (error) {
        console.error(error)
        setFallo(true)
      }
    })
    return () => {
      cancelado = true
      observador?.disconnect()
      camiones.current = {}
      capa3d.current = null
      mapa.current?.remove()
      mapa.current = null
    }
    // El mapa se crea una sola vez; los cambios de municipio se aplican abajo.
  }, [])

  useEffect(() => {
    if (!listo) return undefined
    const m = mapa.current
    m.getSource('limite').setData(limite ?? { type: 'FeatureCollection', features: [] })
    m.getSource('rutas').setData({
      type: 'FeatureCollection',
      features: rutas.map((r) => ({
        type: 'Feature',
        properties: { color: r.color, marcada: resaltadas.includes(r.id) },
        geometry: { type: 'LineString', coordinates: r.linea },
      })),
    })
    const marcas = []
    const poner = (el, lngLat, anchor = 'center') => marcas.push(new Marker({ element: el, anchor }).setLngLat(lngLat).addTo(m))
    if (rutas[0]) {
      const base = elemento('mr-base', '<span><svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" fill="#fff"/></svg></span>')
      base.title = 'Base de los camiones (ejemplo)'
      poner(base, rutas[0].base, 'bottom')
    }
    for (const r of marcadas) {
      r.paradas.forEach((p, i) => {
        const el = elemento(`mr-parada${i < r.hechas ? ' hecha' : ''}`, String(i + 1))
        el.style.setProperty('--c', r.color)
        el.title = `${r.nombre} · parada ${i + 1} · ${p.calle} · ${i < r.hechas ? 'atendida' : 'sin atender'}`
        poner(el, p.lngLat)
      })
      const rotulo = elemento('mr-rotulo', r.nombre)
      rotulo.style.setProperty('--c', r.color)
      poner(rotulo, r.paradas[Math.floor(r.paradas.length / 2)].lngLat, 'top')
    }
    return () => marcas.forEach((x) => x.remove())
  }, [listo, firma, limite])

  useEffect(() => {
    if (!listo) return undefined
    const base = rutas[0]?.base
    // Un lugar que cae justo en la base se corre a un lado para que no quede tapado.
    const tapado = (l) => base && Math.hypot(l.lngLat[0] - base[0], l.lngLat[1] - base[1]) < 0.002
    const marcas = lugares.map((l) =>
      new Marker({ element: marcaLugar(l), anchor: 'bottom', offset: tapado(l) ? [-44, 6] : [0, 0] })
        .setLngLat(l.lngLat)
        .setPopup(new Popup({ offset: 40, maxWidth: '240px' }).setDOMContent(ficha(l)))
        .addTo(mapa.current),
    )
    return () => marcas.forEach((x) => x.remove())
  }, [listo, lugares])

  // Encuadre: solo al cambiar de municipio, de rutas resaltadas, de ángulo o de tamaño.
  const encuadre = `${municipio.id}|${resaltadas.join()}|${inclinado}|${vuelta}`
  useEffect(() => {
    if (!listo) return
    const puntos = (marcadas.length ? marcadas : rutas).flatMap((r) => r.linea)
    if (puntos.length) encuadrar(mapa.current, puntos, inclinado ? INCLINADA : PLANA)
  }, [listo, encuadre])

  useEffect(() => {
    if (!listo) return
    const vivos = new Set()
    for (const r of marcadas) {
      vivos.add(r.id)
      let marca = camiones.current[r.id]
      if (!marca) {
        const el = elemento('mr-camion', '<div></div><b></b>')
        marca = camiones.current[r.id] = new Marker({ element: el, anchor: 'bottom' }).setLngLat(r.lngLat).addTo(mapa.current)
      }
      const el = marca.getElement()
      if (el.dataset.color !== r.color) {
        el.dataset.color = r.color
        el.querySelector('div').innerHTML = camionSvg(r.color)
      }
      el.classList.toggle('andando', r.activa)
      el.classList.toggle('con-3d', con3d)
      el.title = `Camión ${r.camion} · ${r.nombre} · ${r.estadoNombre} (simulado)`
      el.querySelector('b').textContent = r.camion
      el.querySelector('div').style.transform = r.haciaOeste ? 'scaleX(-1)' : ''
      marca.setLngLat(r.lngLat)
    }
    for (const id of Object.keys(camiones.current)) {
      if (vivos.has(id)) continue
      camiones.current[id].remove()
      delete camiones.current[id]
    }
    capa3d.current?.actualizar(marcadas.map((r) => ({ id: r.id, ruta: r, avance: r.dibujo, activa: r.activa, color: r.color })))
  })

  const recentrar = () => setVuelta((v) => v + 1)
  const ampliar = () => (document.fullscreenElement ? document.exitFullscreen() : marco.current.requestFullscreen?.())

  return (
    <div ref={marco} className="mr-marco">
      {fallo ? <div className="mr-fallo">Este navegador no puede dibujar el mapa inclinado (WebGL desactivado).</div> : <div ref={caja} className="mr-mapa" />}
      <div className="mr-controles">
        <button type="button" onClick={ampliar} title="Pantalla completa">⤢</button>
        <span>
          <button type="button" onClick={() => mapa.current?.zoomIn()} title="Acercar">+</button>
          <button type="button" onClick={() => mapa.current?.zoomOut()} title="Alejar">−</button>
        </span>
        <button type="button" onClick={recentrar} title="Volver a centrar">◎</button>
        <button type="button" onClick={onInclinar} title={inclinado ? 'Ver desde arriba' : 'Ver inclinado'}>{inclinado ? '2D' : '3D'}</button>
      </div>
    </div>
  )
}
