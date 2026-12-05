import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import VistaMapa from './views/VistaMapa.jsx'
import VistaDetector from './views/VistaDetector.jsx'
import VistaIdeas from './views/VistaIdeas.jsx'
import VistaRecolector from './views/VistaRecolector.jsx'
import { useGuardado } from './hooks/useGuardado.js'
import { RECOLECTORES } from './data/recolectores.js'

// El tablero trae su propio motor de mapas: se carga solo al abrirlo.
const VistaRutas = lazy(() => import('./views/VistaRutas.jsx'))

const VISTAS = [
  ['mapa', 'Mapa'],
  ['rutas', 'Rutas'],
  ['detector', 'Detector'],
  ['ideas', 'Ideas'],
  ['recolector', 'Recolector'],
]

const vistaDeUrl = () => {
  const id = window.location.hash.slice(1)
  return VISTAS.some(([v]) => v === id) ? id : 'mapa'
}

export default function App() {
  const [vista, setVista] = useState(vistaDeUrl)
  const [deptos, setDeptos] = useState(null)
  const [munis, setMunis] = useState(null)
  const [error, setError] = useState('')
  const [inicio, setInicio] = useState(null)
  const [propios, setPropios] = useGuardado('cachivache.puntos', [])
  const [solicitudes, setSolicitudes] = useGuardado('cachivache.solicitudes', [])
  const [revisiones, setRevisiones] = useGuardado('cachivache.revisiones', [])

  useEffect(() => {
    const alCambiar = () => {
      setVista(vistaDeUrl())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  useEffect(() => {
    const leer = (ruta) =>
      fetch(ruta).then((r) => {
        if (!r.ok) throw new Error(ruta)
        return r.json()
      })
    Promise.all([leer('/geo/departamentos.geojson'), leer('/geo/municipios.geojson')])
      .then(([d, m]) => {
        setDeptos(d)
        setMunis(m)
      })
      .catch(() => setError('No se pudo leer el mapa.'))
  }, [])

  const catalogo = useMemo(() => [...RECOLECTORES, ...propios], [propios])
  const pendientes = solicitudes.filter((s) => s.estado === 'pendiente').length

  function ir(id) {
    if (id !== 'mapa') setInicio(null)
    window.location.hash = id
  }

  function verEnMapa({ id, capa = 'recolectores', departamento = 'Cochabamba' }) {
    setInicio({ id, capa, depto: departamento })
    window.location.hash = 'mapa'
  }

  function pedir(datos) {
    setSolicitudes((lista) => [{ ...datos, id: `s-${Date.now()}`, estado: 'pendiente' }, ...lista])
  }

  function responder(id, estado) {
    setSolicitudes((lista) => lista.map((s) => (s.id === id ? { ...s, estado } : s)))
  }

  function publicar(punto) {
    const feature = deptos?.features.find((f) => f.properties.nombre_dep === punto.departamento)
    const centro = feature ? L.geoJSON(feature).getBounds().getCenter() : L.latLng(-17.39, -66.16)
    const id = `propio-${Date.now()}`
    const enCbba = punto.departamento === 'Cochabamba'
    // La ubicación es aproximada: centro del departamento (o del Cercado en Cochabamba).
    const base = enCbba ? L.latLng(-17.39, -66.16) : centro
    setPropios((lista) => [
      ...lista,
      {
        ...punto,
        id,
        zona: enCbba ? 'Cochabamba' : punto.departamento,
        etiqueta: enCbba ? 'Cercado' : punto.departamento,
        lat: base.lat + lista.length * 0.006,
        lng: base.lng + lista.length * 0.006,
      },
    ])
    verEnMapa({ id, departamento: punto.departamento })
  }

  return (
    <div className="pagina">
      {vista !== 'rutas' && (
        <nav className="barra">
          <button type="button" className="marca" onClick={() => { setInicio(null); ir('mapa') }}>Cachivache</button>
          <div>
            {VISTAS.map(([id, nombre]) => (
              <button key={id} type="button" aria-current={vista === id ? 'page' : undefined} onClick={() => ir(id)}>
                {nombre}
                {id === 'recolector' && pendientes > 0 && <b>{pendientes}</b>}
              </button>
            ))}
          </div>
        </nav>
      )}
      {vista === 'rutas' && (
        <Suspense fallback={<p className="vista">Cargando rutas…</p>}>
          <VistaRutas munis={munis} ir={ir} />
        </Suspense>
      )}

      {vista === 'mapa' && (
        <VistaMapa deptos={deptos} munis={munis} error={error} catalogo={catalogo} inicio={inicio} onPedir={pedir} ir={ir} />
      )}
      {vista === 'detector' && (
        <VistaDetector
          catalogo={catalogo}
          revisiones={revisiones}
          onRevision={(r) => setRevisiones((lista) => [...lista, r])}
          onPedir={pedir}
          verEnMapa={verEnMapa}
          ir={ir}
        />
      )}
      {vista === 'ideas' && <VistaIdeas />}
      {vista === 'recolector' && (
        <VistaRecolector deptos={deptos} solicitudes={solicitudes} onResponder={responder} onPublicar={publicar} />
      )}
    </div>
  )
}
