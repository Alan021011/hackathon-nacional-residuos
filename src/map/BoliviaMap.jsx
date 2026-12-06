import { useEffect, useMemo, useState } from 'react'
import {
  GeoJSON,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import { MATERIALES, mejorPrecio } from '../data/recolectores.js'
import Carros, { LeyendaRutas } from './Carros.jsx'
import { RUTAS_COCHABAMBA } from '../data/rutasCochabamba.js'

const TINTA = Object.fromEntries(MATERIALES.map((m) => [m.id, m.tinta]))

const DEPTO_COLOR = {
  Chuquisaca: '#6fcf73',
  'La Paz': '#2fbf6b',
  Cochabamba: '#c4f542',
  Oruro: '#9be27a',
  Potosí: '#45c97c',
  Tarija: '#86dc93',
  'Santa Cruz': '#a6e65c',
  Beni: '#58cc82',
  Pando: '#35bd93',
}

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
// Desde este acercamiento aparecen las calles y los precios.
const ZOOM_DETALLE = 10.5
const MAX_BOUNDS = [
  [-33, -73.5],
  [-8.6, -56.2],
]

export default function BoliviaMap({
  deptos,
  munisDepto,
  depto,
  zona,
  puntos,
  base,
  palabra,
  activos,
  selectedId,
  onDepto,
  onHoverDepto,
  onZona,
  onHoverZona,
  onPunto,
  cerca,
}) {
  const [zoom, setZoom] = useState(6)
  const detalle = Boolean(depto) && zoom >= ZOOM_DETALLE
  const rutas = depto === 'Cochabamba' && detalle

  const conteo = useMemo(() => {
    const map = {}
    for (const p of base) map[p.zona] = (map[p.zona] || 0) + 1
    return map
  }, [base])

  const badge = useMemo(() => {
    const feature = deptos.features.find((f) => f.properties.nombre_dep === 'Cochabamba')
    if (!feature) return null
    return L.geoJSON(feature).getBounds().getCenter()
  }, [deptos])

  const marcadores = useMemo(
    () =>
      puntos.map((p) => {
        const activo = p.id === selectedId
        const mejor = p.tipo ? null : mejorPrecio(p, activos)
        if (!p.tipo && !mejor) return null
        const etiqueta = mejor ? pinIcon(p, mejor, activo) : sitioIcon(p.tipo, activo)
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={detalle || activo ? etiqueta : puntoIcon(p.tipo)}
            zIndexOffset={activo ? 800 : 500}
            eventHandlers={{ click: () => onPunto(p.id) }}
          >
            <Tooltip direction="top" offset={[0, detalle || activo ? -34 : -8]} opacity={1} className="tip-pin">
              {p.nombre}
            </Tooltip>
          </Marker>
        )
      }),
    [puntos, selectedId, activos, detalle, onPunto],
  )

  return (
    <>
    <MapContainer
      center={[-16.7, -64.6]}
      zoom={6}
      minZoom={5}
      maxZoom={16}
      zoomSnap={0.25}
      zoomControl={false}
      fadeAnimation={false}
      scrollWheelZoom={false}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={0.85}
      className="mapa"
    >
      {detalle && (
        <TileLayer
          url={TILES}
          attribution='&copy; colaboradores de OpenStreetMap · Límites: lab-tecnosocial, uso referencial'
        />
      )}
      <ZoomControl position="bottomright" />
      <SoltarScroll />
      <VigilarZoom onZoom={setZoom} />
      <Encuadre
        depto={depto}
        deptos={deptos}
        munisDepto={munisDepto}
        puntos={puntos}
        zona={zona}
        selectedId={selectedId}
        cerca={cerca}
      />

      {!depto && (
        <GeoJSON
          data={deptos}
          style={(feature) => estiloDepto(feature.properties.nombre_dep)}
          onEachFeature={(feature, layer) => {
            const nombre = feature.properties.nombre_dep
            layer.bindTooltip(nombre, { sticky: true, direction: 'center', className: 'tip-depto' })
            layer.on({
              mouseover: () => {
                layer.setStyle({ fillOpacity: 0.9, weight: 2.4 })
                onHoverDepto(nombre)
              },
              mouseout: () => {
                layer.setStyle(estiloDepto(nombre))
                onHoverDepto(null)
              },
              click: () => onDepto(nombre),
            })
          }}
        />
      )}

      {!depto && badge && (
        <Marker
          position={badge}
          icon={badgeIcon()}
          zIndexOffset={400}
          eventHandlers={{ click: () => onDepto('Cochabamba') }}
        />
      )}

      {depto && munisDepto && (
        <GeoJSON
          key={`${depto}-${zona ?? ''}-${palabra[0]}-${puntos.length}-${detalle}`}
          data={munisDepto}
          style={(feature) => estiloMuni(feature.properties.nombre_mun, zona, conteo, detalle)}
          onEachFeature={(feature, layer) => {
            const nombre = feature.properties.nombre_mun
            const n = conteo[nombre] || 0
            const texto = n
              ? `${nombre} · ${n} ${palabra[n === 1 ? 0 : 1]}`
              : nombre
            layer.bindTooltip(texto, { sticky: true, className: 'tip-muni' })
            layer.on({
              mouseover: () => {
                layer.setStyle({ ...estiloMuni(nombre, zona, conteo, detalle), fillColor: '#c4f542', weight: 2.2 })
                onHoverZona(nombre)
              },
              mouseout: () => {
                layer.setStyle(estiloMuni(nombre, zona, conteo, detalle))
                onHoverZona(null)
              },
              click: () => onZona(nombre),
            })
          }}
        />
      )}

      {detalle && <Mascara key={depto} deptos={deptos} depto={depto} />}

      <Carros activo={rutas} />
      {marcadores}
    </MapContainer>
    {rutas && <LeyendaRutas />}
    </>
  )
}

function SoltarScroll() {
  const map = useMap()
  useEffect(() => {
    const caja = map.getContainer()
    if (map.scrollWheelZoom) map.scrollWheelZoom.disable()
    const alGirar = (event) => {
      if (event.ctrlKey || !caja.contains(event.target)) return
      event.preventDefault()
      window.scrollBy(0, event.deltaY)
    }
    window.addEventListener('wheel', alGirar, { passive: false, capture: true })
    return () => window.removeEventListener('wheel', alGirar, { capture: true })
  }, [map])
  return null
}

// Tapa todo lo que no sea el departamento elegido.
function mascaraDepto(deptos, depto) {
  const huecos = deptos.features
    .filter((feature) => feature.properties.nombre_dep === depto)
    .flatMap(({ geometry }) => {
      if (geometry.type === 'Polygon') return [geometry.coordinates[0]]
      if (geometry.type === 'MultiPolygon') return geometry.coordinates.map((poligono) => poligono[0])
      return []
    })
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [[[-85, 5], [-45, 5], [-45, -40], [-85, -40], [-85, 5]], ...huecos],
    },
  }
}

function Mascara({ deptos, depto }) {
  const map = useMap()
  const [listo, setListo] = useState(false)
  const data = useMemo(() => mascaraDepto(deptos, depto), [deptos, depto])
  useEffect(() => {
    if (!map.getPane('mascara')) {
      const pane = map.createPane('mascara')
      pane.style.zIndex = '250'
      pane.style.pointerEvents = 'none'
    }
    setListo(true)
  }, [map])
  if (!listo) return null
  return (
    <GeoJSON
      data={data}
      pane="mascara"
      style={{
        fillColor: '#0f4d30',
        fillOpacity: 1,
        color: '#0f4d30',
        weight: 0,
        fillRule: 'evenodd',
      }}
    />
  )
}

function margen() {
  if (window.innerWidth < 800) {
    return { paddingTopLeft: [18, 18], paddingBottomRight: [18, Math.round(window.innerHeight * 0.48)] }
  }
  return { paddingTopLeft: [430, 36], paddingBottomRight: [40, 36] }
}

function VigilarZoom({ onZoom }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) })
  return null
}

function Encuadre({ depto, deptos, munisDepto, puntos, zona, selectedId, cerca }) {
  const map = useMap()
  useEffect(() => {
    const pad = margen()
    const volar = (limites, maxZoom) => map.flyToBounds(limites, { ...pad, duration: 0.9, maxZoom })
    if (!depto) {
      volar(L.geoJSON(deptos).getBounds(), 6.4)
      return
    }
    const elegido = puntos.find((p) => p.id === selectedId)
    if (elegido) {
      volar(L.latLngBounds([[elegido.lat, elegido.lng], [elegido.lat, elegido.lng]]), 14)
      return
    }
    if ((zona || cerca) && puntos.length) {
      volar(L.latLngBounds(puntos.map((p) => [p.lat, p.lng])).pad(0.2), 13)
      return
    }
    if (depto === 'Cochabamba' && !zona && !selectedId && !cerca) {
      const eje = RUTAS_COCHABAMBA.flatMap((ruta) => ruta.puntos)
      volar(L.latLngBounds(eje).pad(0.12), 12)
      return
    }
    if (!munisDepto) return
    const partes = zona
      ? { ...munisDepto, features: munisDepto.features.filter((f) => f.properties.nombre_mun === zona) }
      : munisDepto
    volar(L.geoJSON(partes).getBounds(), zona ? 12 : 9)
  }, [depto, deptos, munisDepto, map, puntos, zona, selectedId, cerca])
  return null
}

function estiloDepto(nombre) {
  return {
    color: '#07321f',
    weight: nombre === 'Cochabamba' ? 2.2 : 1.25,
    fillColor: DEPTO_COLOR[nombre] || '#6fcf73',
    fillOpacity: nombre === 'Cochabamba' ? 1 : 0.85,
  }
}

function estiloMuni(nombre, zona, conteo, detalle) {
  const n = conteo[nombre] || 0
  const selected = nombre === zona
  return {
    color: selected ? '#07321f' : n ? '#0b6b3a' : '#5f9576',
    weight: selected ? 3 : n ? 2 : 1,
    fillColor: n ? (detalle ? '#22c55e' : '#8fe3a8') : detalle ? '#ffffff' : '#e9f9ee',
    // Sin calles de fondo, el departamento se pinta sólido.
    fillOpacity: detalle ? (selected ? 0.3 : n ? 0.16 : 0.08) : 1,
  }
}

function badgeIcon() {
  return L.divIcon({
    className: 'badge-icon',
    html: '<div class="badge-hay"><b>Cochabamba</b><span>hay recolectores</span></div>',
    iconSize: [148, 46],
    iconAnchor: [74, 52],
  })
}

function puntoIcon(tipo) {
  return L.divIcon({
    className: 'pin-icon',
    html: `<div class="punto ${tipo ?? 'recolector'}"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

function sitioIcon(tipo, activo) {
  const texto = tipo === 'caja' ? 'Caja' : 'Planta'
  return L.divIcon({
    className: 'pin-icon',
    html: `<div class="pin ${tipo} ${activo ? 'activo' : ''}"><strong>${texto}</strong></div>`,
    iconSize: [74, 34],
    iconAnchor: [37, 34],
  })
}

function pinIcon(recolector, mejor, activo) {
  const tinta = TINTA[mejor.id] || '#07321f'
  const viaje = recolector.transporte ? 'con' : 'sin'
  const precio = mejor.precio.toFixed(2).replace('.', ',')
  return L.divIcon({
    className: 'pin-icon',
    html: `<div class="pin ${viaje} ${activo ? 'activo' : ''}" style="--tinta:${tinta}">
      <em>${mejor.etiqueta}</em>
      <strong>${precio}</strong>
    </div>`,
    iconSize: [74, 34],
    iconAnchor: [37, 34],
  })
}
