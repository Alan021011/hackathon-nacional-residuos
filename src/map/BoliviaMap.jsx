import { useEffect, useMemo, useState } from 'react'
import {
  GeoJSON,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import { MATERIALES, mejorPrecio } from '../data/recolectores.js'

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

const TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
const LABELS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}'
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
}) {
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

  return (
    <MapContainer
      center={[-16.7, -64.6]}
      zoom={6}
      minZoom={5}
      maxZoom={16}
      zoomSnap={0.25}
      zoomControl={false}
      scrollWheelZoom={false}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={0.85}
      className="mapa"
    >
      {depto && (
        <TileLayer
          url={TILES}
          attribution='&copy; Esri, HERE, Garmin, OSM · Límites: lab-tecnosocial, uso referencial'
        />
      )}
      <ZoomControl position="bottomright" />
      <SoltarScroll />
      <Encuadre depto={depto} deptos={deptos} munisDepto={munisDepto} puntos={puntos} />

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
          key={`${depto}-${zona ?? ''}-${palabra[0]}-${puntos.length}`}
          data={munisDepto}
          style={(feature) => estiloMuni(feature.properties.nombre_mun, zona, conteo)}
          onEachFeature={(feature, layer) => {
            const nombre = feature.properties.nombre_mun
            const n = conteo[nombre] || 0
            const texto = n
              ? `${nombre} · ${n} ${palabra[n === 1 ? 0 : 1]}`
              : nombre
            layer.bindTooltip(texto, { sticky: true, className: 'tip-muni' })
            layer.on({
              mouseover: () => {
                layer.setStyle({ ...estiloMuni(nombre, zona, conteo), fillOpacity: 0.88, weight: 2.2 })
                onHoverZona(nombre)
              },
              mouseout: () => {
                layer.setStyle(estiloMuni(nombre, zona, conteo))
                onHoverZona(null)
              },
              click: () => onZona(nombre),
            })
          }}
        />
      )}

      {depto && <Mascara deptos={deptos} />}
      {depto && <Etiquetas />}

      {puntos.map((p) => {
        const activo = p.id === selectedId
        const mejor = p.tipo === 'planta' ? null : mejorPrecio(p, activos)
        if (p.tipo !== 'planta' && !mejor) return null
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={mejor ? pinIcon(p, mejor, activo) : plantaIcon(activo)}
            zIndexOffset={activo ? 800 : 500}
            eventHandlers={{ click: () => onPunto(p.id) }}
          >
            <Tooltip direction="top" offset={[0, -18]} opacity={1} className="tip-pin">
              {p.nombre}
            </Tooltip>
          </Marker>
        )
      })}
    </MapContainer>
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

function mascaraBolivia(deptos) {
  const huecos = deptos.features.flatMap((feature) => {
    const geometria = feature.geometry
    if (geometria.type === 'Polygon') return [geometria.coordinates[0]]
    if (geometria.type === 'MultiPolygon') return geometria.coordinates.map((poligono) => poligono[0])
    return []
  })
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [
        [[-73, -8], [-55, -8], [-55, -25], [-73, -25], [-73, -8]],
        ...huecos,
      ],
    },
  }
}

function Mascara({ deptos }) {
  const map = useMap()
  const [listo, setListo] = useState(false)
  const data = useMemo(() => mascaraBolivia(deptos), [deptos])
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

function Etiquetas() {
  const map = useMap()
  const [listo, setListo] = useState(false)
  useEffect(() => {
    if (!map.getPane('labels')) {
      const pane = map.createPane('labels')
      pane.style.zIndex = '450'
      pane.style.pointerEvents = 'none'
    }
    setListo(true)
  }, [map])
  if (!listo) return null
  return <TileLayer url={LABELS} pane="labels" />
}

function margen() {
  if (window.innerWidth < 800) {
    return { paddingTopLeft: [18, 18], paddingBottomRight: [18, Math.round(window.innerHeight * 0.48)] }
  }
  return { paddingTopLeft: [430, 36], paddingBottomRight: [40, 36] }
}

function Encuadre({ depto, deptos, munisDepto, puntos }) {
  const map = useMap()
  useEffect(() => {
    const pad = margen()
    if (!depto) {
      map.flyToBounds(L.geoJSON(deptos).getBounds(), { ...pad, duration: 0.85, maxZoom: 6.4 })
      return
    }
    if (puntos.length) {
      const zonaVisible = L.latLngBounds(puntos.map((p) => [p.lat, p.lng])).pad(0.45)
      map.flyToBounds(zonaVisible, { ...pad, duration: 0.9, maxZoom: 13 })
      return
    }
    if (!munisDepto) return
    map.flyToBounds(L.geoJSON(munisDepto).getBounds(), { ...pad, duration: 0.9, maxZoom: 9 })
  }, [depto, deptos, munisDepto, map, puntos])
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

function estiloMuni(nombre, zona, conteo) {
  const n = conteo[nombre] || 0
  const selected = nombre === zona
  return {
    color: selected ? '#07321f' : n ? '#0b6b3a' : '#5f9576',
    weight: selected ? 3 : n ? 2.2 : 1.1,
    fillColor: n ? '#22c55e' : '#ffffff',
    fillOpacity: selected ? 0.48 : n ? 0.2 : 0.1,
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

function plantaIcon(activo) {
  return L.divIcon({
    className: 'pin-icon',
    html: `<div class="pin planta ${activo ? 'activo' : ''}"><strong>Planta</strong></div>`,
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
