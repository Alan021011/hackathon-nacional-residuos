// Mapa de CICLO MAPS en MapLibre: edificios en 3D (OpenFreeMap), rutas, camiones 3D de ejemplo y puntos por capa.
// Con modo 2D queda plano y sin edificios, más liviano para celulares.
import { useEffect, useRef, useState } from 'react'
import { Map as Mapa, Marker, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { crearCapaCamiones } from './camiones3d.js'
import { segun, t, useIdioma } from '../i18n/idioma.js'

setWorkerUrl(workerUrl)

const VECTOR = 'https://tiles.openfreemap.org/styles/liberty'
const RESPALDO = {
  version: 8,
  sources: {
    calles: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© colaboradores de OpenStreetMap' },
  },
  layers: [{ id: 'calles', type: 'raster', source: 'calles' }],
}
const INCLINADO = { pitch: 58, bearing: -22 }
const PLANO = { pitch: 0, bearing: 0 }
const VACIO = { type: 'FeatureCollection', features: [] }
const TEXTOS = {
  'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda del mouse para acercar el mapa',
  'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda del mouse para acercar el mapa',
  'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
  'NavigationControl.ZoomIn': 'Acercar',
  'NavigationControl.ZoomOut': 'Alejar',
  'NavigationControl.ResetBearing': 'Volver al norte',
}

const TEXTS_EN = {
  'CooperativeGesturesHandler.WindowsHelpText': 'Use Ctrl + scroll to zoom the map',
  'CooperativeGesturesHandler.MacHelpText': 'Use ⌘ + scroll to zoom the map',
  'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to move the map',
  'NavigationControl.ZoomIn': 'Zoom in',
  'NavigationControl.ZoomOut': 'Zoom out',
  'NavigationControl.ResetBearing': 'Reset bearing to north',
}

async function elegirEstilo() {
  try {
    const r = await fetch(VECTOR, { signal: AbortSignal.timeout(6000) })
    if (!r.ok) throw new Error(String(r.status))
    const estilo = await r.json()
    // Sin íconos de comercios (se confunden con nuestros puntos). Los edificios 3D se quedan, en tono claro.
    estilo.layers = estilo.layers.filter((l) => !/^poi/.test(l.id))
    const edificios = estilo.layers.find((l) => l.id === 'building-3d')
    if (edificios) {
      edificios.minzoom = 13.5
      edificios.paint = { ...edificios.paint, 'fill-extrusion-color': '#e7ece6', 'fill-extrusion-opacity': 0.85 }
    }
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

const ICONO_CAMION = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h12v11H2zM14 10h4l4 4v3h-8M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/></svg>'

// vistaInicial: centro y zoom al abrir (la página de entrada lo abre más cerca, para que se vean los camiones).
export default function MapaPublico3d({ lugares, punto, capas, foco, camiones, rutas, modo3d, colorDe, crearPopup, crearPopupCamion, vistaInicial }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const capa3d = useRef(null)
  const popup = useRef(null)
  const lugaresRef = useRef(lugares)
  const marcasCiclo = useRef(new Map())
  const marcasCamion = useRef(new Map())
  const marcaPunto = useRef(null)
  const [listo, setListo] = useState(false)
  const [con3d, setCon3d] = useState(false)
  lugaresRef.current = lugares
  useIdioma()

  useEffect(() => {
    let cancelado = false
    let observador
    elegirEstilo().then((style) => {
      if (cancelado) return
      const m = new Mapa({
        container: caja.current,
        style,
        center: vistaInicial?.center ?? [-63.1821, -17.7833],
        zoom: vistaInicial?.zoom ?? 12,
        maxZoom: 18,
        cooperativeGestures: true,
        locale: segun(TEXTOS, TEXTS_EN),
        attributionControl: { compact: true, customAttribution: t('Rutas de ejemplo: OSRM · Camión: Kenney (CC0)') },
        ...(modo3d ? INCLINADO : PLANO),
      })
      m.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
      popup.current = new Popup({ closeButton: true, maxWidth: '280px', offset: 12 })
      m.once('style.load', () => {
        m.addSource('rutas', { type: 'geojson', data: VACIO })
        m.addSource('lugares', { type: 'geojson', data: VACIO })
        const redondo = { 'line-cap': 'round', 'line-join': 'round' }
        m.addLayer({ id: 'rutas-inactivas', type: 'line', source: 'rutas', filter: ['!', ['get', 'activa']], layout: redondo, paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': 0.5, 'line-dasharray': [1.5, 2] } })
        m.addLayer({ id: 'rutas-borde', type: 'line', source: 'rutas', filter: ['get', 'activa'], layout: redondo, paint: { 'line-color': '#ffffff', 'line-width': 8 } })
        m.addLayer({ id: 'rutas-activas', type: 'line', source: 'rutas', filter: ['get', 'activa'], layout: redondo, paint: { 'line-color': ['get', 'color'], 'line-width': 4.5 } })
        m.addLayer({
          id: 'lugares', type: 'circle', source: 'lugares',
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 15, 9],
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 2.5,
            'circle-pitch-alignment': 'map',
          },
        })
        m.on('mouseenter', 'lugares', () => { m.getCanvas().style.cursor = 'pointer' })
        m.on('mouseleave', 'lugares', () => { m.getCanvas().style.cursor = '' })
        m.on('click', 'lugares', (e) => {
          const l = lugaresRef.current.find((x) => x.id === e.features[0].properties.id)
          if (l) popup.current.setLngLat([l.lng, l.lat]).setDOMContent(crearPopup(l)).addTo(m)
        })
        capa3d.current = crearCapaCamiones({ alCargar: () => setCon3d(true), alFallar: () => setCon3d(false) })
        m.addLayer(capa3d.current)
        setListo(true)
      })
      mapa.current = m
      observador = new ResizeObserver(() => m.resize())
      observador.observe(caja.current)
    })
    return () => {
      cancelado = true
      observador?.disconnect()
      mapa.current?.remove()
      mapa.current = null
      capa3d.current = null
      marcasCiclo.current.clear()
      marcasCamion.current.clear()
    }
    // El mapa se crea una sola vez; los datos se actualizan en los efectos de abajo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Inclinado con edificios, o plano.
  useEffect(() => {
    const m = mapa.current
    if (!listo) return
    m.easeTo({ ...(modo3d ? INCLINADO : PLANO), duration: 700 })
    if (m.getLayer('building-3d')) m.setLayoutProperty('building-3d', 'visibility', modo3d ? 'visible' : 'none')
    if (modo3d) m.dragRotate.enable()
    else m.dragRotate.disable()
  }, [listo, modo3d])

  // Puntos del catálogo (círculos) y contenedores CICLO (marcador con su porcentaje).
  useEffect(() => {
    if (!listo) return
    const m = mapa.current
    m.getSource('lugares').setData({
      type: 'FeatureCollection',
      features: lugares
        .filter((l) => l.lat != null && l.tipo !== 'ciclo' && capas.has(l.tipo))
        .map((l) => ({ type: 'Feature', properties: { id: l.id, color: colorDe(l.tipo) }, geometry: { type: 'Point', coordinates: [l.lng, l.lat] } })),
    })
    const vivos = new Set()
    for (const l of lugares) {
      if (l.tipo !== 'ciclo' || !capas.has('ciclo')) continue
      vivos.add(l.id)
      const pct = Math.round(Math.min(l.nivel ?? 0, 1) * 100)
      let mk = marcasCiclo.current.get(l.id)
      if (!mk) {
        const el = elemento('cm-pin-ciclo')
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          const actual = lugaresRef.current.find((x) => x.id === l.id)
          popup.current.setLngLat([actual.lng, actual.lat]).setDOMContent(crearPopup(actual)).addTo(m)
        })
        mk = new Marker({ element: el }).setLngLat([l.lng, l.lat]).addTo(m)
        marcasCiclo.current.set(l.id, mk)
      }
      const el = mk.getElement()
      el.className = `cm-pin-ciclo cm-pin-ciclo-${l.estado}`
      el.innerHTML = `<span>${pct}%</span>`
      el.title = `${t(l.nombre)}: ${pct}%`
    }
    for (const [id, mk] of marcasCiclo.current) {
      if (vivos.has(id)) continue
      mk.remove()
      marcasCiclo.current.delete(id)
    }
  }, [listo, lugares, capas, colorDe, crearPopup])

  // Recorridos: continuos si el camión está trabajando, punteados si no.
  const activas = camiones.map((c) => c.ruta.id).join(',')
  useEffect(() => {
    if (!listo) return
    const ver = capas.has('camion')
    mapa.current.getSource('rutas').setData(
      ver
        ? { type: 'FeatureCollection', features: rutas.map((r) => ({ type: 'Feature', properties: { color: r.color, activa: activas.split(',').includes(r.id) }, geometry: { type: 'LineString', coordinates: r.linea } })) }
        : VACIO,
    )
  }, [listo, capas, activas, rutas])

  // Camiones: modelo 3D en la capa propia y una placa encima (o un ícono si el modelo no cargó).
  useEffect(() => {
    if (!listo) return
    const m = mapa.current
    const ver = capas.has('camion')
    capa3d.current?.actualizar(ver ? camiones.map((c) => ({ id: c.ruta.id, ruta: c.ruta, avance: c.avance, activa: true, color: c.ruta.color })) : [])
    const vivos = new Set()
    if (ver) {
      for (const c of camiones) {
        vivos.add(c.ruta.id)
        let mk = marcasCamion.current.get(c.ruta.id)
        if (!mk) {
          const el = elemento('cm-placa')
          el.style.setProperty('--c', c.ruta.color)
          el.title = `${c.ruta.id} · ${t(c.ruta.nombre)} (${t('simulado')})`
          el.addEventListener('click', (e) => {
            e.stopPropagation()
            popup.current.setLngLat(mk.getLngLat()).setDOMContent(crearPopupCamion(c.ruta)).addTo(m)
          })
          mk =new Marker({ element: el, anchor: 'bottom', offset: [0, -26] }).setLngLat(c.lngLat).addTo(m)
          marcasCamion.current.set(c.ruta.id, mk)
        } else mk.setLngLat(c.lngLat)
        mk.getElement().innerHTML = `${con3d ? '' : ICONO_CAMION}<b>${c.ruta.id}</b>`
      }
    }
    for (const [id, mk] of marcasCamion.current) {
      if (vivos.has(id)) continue
      mk.remove()
      marcasCamion.current.delete(id)
    }
  }, [listo, camiones, capas, con3d])

  // Punto buscado.
  useEffect(() => {
    if (!listo) return
    marcaPunto.current?.remove()
    if (!punto) return
    const el = elemento('cm-pin-yo', '<i></i>')
    el.title = t('Tu ubicación')
    marcaPunto.current = new Marker({ element: el }).setLngLat([punto.lng, punto.lat]).addTo(mapa.current)
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    mapa.current.flyTo({ center: [punto.lng, punto.lat], zoom: 15, ...(modo3d ? INCLINADO : PLANO), duration: quieto ? 0 : 1600, essential: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, punto])

  // Ir a un lugar elegido en una lista.
  useEffect(() => {
    if (!listo || !foco) return
    const l = lugaresRef.current.find((x) => x.id === foco.id)
    if (!l || l.lat == null) return
    mapa.current.flyTo({ center: [l.lng, l.lat], zoom: 16.5, duration: 900 })
    mapa.current.once('moveend', () => popup.current.setLngLat([l.lng, l.lat]).setDOMContent(crearPopup(l)).addTo(mapa.current))
  }, [listo, foco, crearPopup])

  return <div ref={caja} className="mapa-publico" role="region" aria-label={t('Mapa de servicios de residuos')} />
}
