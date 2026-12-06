import { useEffect, useMemo, useState } from 'react'
import { Marker, Polyline, Tooltip } from 'react-leaflet'
import L from 'leaflet'
import { RUTAS_COCHABAMBA, enCamino, largo } from '../data/rutasCochabamba.js'

export default function Carros({ activo }) {
  const [ahora, setAhora] = useState(() => performance.now())
  const cortes = useMemo(
    () => Object.fromEntries(RUTAS_COCHABAMBA.map((ruta) => [ruta.id, largo(ruta.puntos)])),
    [],
  )

  useEffect(() => {
    if (!activo) return undefined
    const id = setInterval(() => setAhora(performance.now()), 80)
    return () => clearInterval(id)
  }, [activo])

  if (!activo) return null
  const segundos = ahora / 1000

  return (
    <>
      {RUTAS_COCHABAMBA.map((ruta) => (
        <Polyline
          key={ruta.id}
          positions={ruta.puntos}
          pathOptions={{ color: '#ffffff', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }}
          interactive={false}
        />
      ))}
      {RUTAS_COCHABAMBA.map((ruta) => (
        <Polyline
          key={`${ruta.id}-color`}
          positions={ruta.puntos}
          pathOptions={{ color: ruta.color, weight: 4, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }}
        >
          <Tooltip sticky className="tip-pin">{ruta.nombre}</Tooltip>
        </Polyline>
      ))}
      {RUTAS_COCHABAMBA.flatMap((ruta) =>
        ruta.carros.map((carro) => {
          const avance = (carro.fase + segundos / carro.segundos) % 1
          const puesto = enCamino(ruta.puntos, cortes[ruta.id], avance)
          return (
            <Marker
              key={carro.id}
              position={[puesto.lat, puesto.lng]}
              icon={camionIcon(ruta.color, puesto.rumbo)}
              zIndexOffset={700}
            >
              <Tooltip direction="top" offset={[0, -16]} className="tip-pin">
                {ruta.nombre}
              </Tooltip>
            </Marker>
          )
        }),
      )}
    </>
  )
}

export function LeyendaRutas() {
  return (
    <div className="leyenda-rutas">
      <strong>Carros basureros</strong>
      {RUTAS_COCHABAMBA.map((ruta) => (
        <span key={ruta.id}>
          <i style={{ background: ruta.color }} />
          {ruta.nombre}
        </span>
      ))}
    </div>
  )
}

function camionIcon(color, rumbo) {
  return L.divIcon({
    className: 'camion-icon',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div class="camion" style="transform:rotate(${rumbo}deg)">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect x="9" y="3" width="14" height="11" rx="2" fill="${color}"/>
        <rect x="7" y="13" width="18" height="12" rx="2" fill="#1c1917"/>
        <circle cx="12" cy="26" r="2.2" fill="#111"/>
        <circle cx="20" cy="26" r="2.2" fill="#111"/>
      </svg>
    </div>`,
  })
}
