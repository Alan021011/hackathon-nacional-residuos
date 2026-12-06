import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import VistaMapa from './views/VistaMapa.jsx'
import VistaDetector from './views/VistaDetector.jsx'
import VistaIdeas from './views/VistaIdeas.jsx'
import VistaCamara from './views/VistaCamara.jsx'
import VistaCelular from './views/VistaCelular.jsx'
import VistaRecolector from './views/VistaRecolector.jsx'
import { useSincronizado } from './datos/useSincronizado.js'
import EstadoConexion from './components/EstadoConexion.jsx'
import { RECOLECTORES } from './data/recolectores.js'
import SelectorIdioma from './components/SelectorIdioma.jsx'
import { t, useIdioma } from './i18n/idioma.js'

// El tablero trae su propio motor de mapas: se carga solo al abrirlo.
const VistaRutas = lazy(() => import('./views/VistaRutas.jsx'))
const VistaPanel = lazy(() => import('./views/VistaPanel.jsx'))
// El tablero trae su propio motor de mapas: se carga solo al abrirlo.
const VistaInicio = lazy(() => import('./views/VistaInicio.jsx'))
const VistaDatos = lazy(() => import('./views/VistaDatos.jsx'))
const VistaContenedores = lazy(() => import('./views/VistaContenedores.jsx'))
const VistaOperador = lazy(() => import('./views/VistaOperador.jsx'))
const VistaCentro = lazy(() => import('./views/VistaCentro.jsx'))

const VISTAS = [
  ['inicio', 'Inicio'],
  ['mapa', 'Mapa'],
  ['rutas', 'Rutas'],
  ['contenedores', 'Contenedores'],
  ['operador', 'Operador'],
  ['centro', 'Centro'],
  ['detector', 'Detector'],
  ['camara', 'Cámara'],
  ['panel', 'En vivo'],
  ['datos', 'Datos e IA'],
  ['ideas', 'Ideas'],
  ['recolector', 'Recolector'],
]

// El celular entra con `#celular=CODIGO` desde el QR del panel.
const salaDeUrl = () => window.location.hash.match(/^#celular=([a-z0-9]{8,16})$/)?.[1]

const vistaDeUrl = () => {
  if (salaDeUrl()) return 'celular'
  const id = window.location.hash.slice(1)
  return VISTAS.some(([v]) => v === id) ? id : 'inicio'
}

export default function App() {
  useIdioma()
  const [vista, setVista] = useState(vistaDeUrl)
  const [deptos, setDeptos] = useState(null)
  const [munis, setMunis] = useState(null)
  const [error, setError] = useState('')
  const [inicio, setInicio] = useState(null)
  const datos = useSincronizado()
  const { puntos: propios, solicitudes, revisiones } = datos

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

  const pedir = datos.pedir
  const responder = datos.responder

  function publicar(punto) {
    const feature = deptos?.features.find((f) => f.properties.nombre_dep === punto.departamento)
    const centro = feature ? L.geoJSON(feature).getBounds().getCenter() : L.latLng(-17.39, -66.16)
    const id = `propio-${Date.now()}`
    const enCbba = punto.departamento === 'Cochabamba'
    // La ubicación es aproximada: centro del departamento (o del Cercado en Cochabamba).
    const base = enCbba ? L.latLng(-17.39, -66.16) : centro
    datos.publicar({
      ...punto,
      id,
      zona: enCbba ? 'Cochabamba' : punto.departamento,
      etiqueta: enCbba ? 'Cercado' : punto.departamento,
      lat: base.lat + propios.length * 0.006,
      lng: base.lng + propios.length * 0.006,
    })
    verEnMapa({ id, departamento: punto.departamento })
  }

  return (
    <div className="pagina">
      {vista !== 'celular' && (
        <nav className="barra">
          <button type="button" className="marca" onClick={() => { setInicio(null); ir('inicio') }}>CICLO</button>
          <div>
            {VISTAS.map(([id, nombre]) => (
              <button key={id} type="button" aria-current={vista === id ? 'page' : undefined} onClick={() => ir(id)}>
                {t(nombre)}
                {id === 'recolector' && pendientes > 0 && <b>{pendientes}</b>}
              </button>
            ))}
          </div>
          <SelectorIdioma />
          <EstadoConexion conexion={datos.conexion} pendientes={datos.pendientesDeEnvio} />
        </nav>
      )}
      {datos.aviso && (
        <p className="alerta aviso-global" role="alert">
          {datos.aviso} <button type="button" onClick={datos.cerrarAviso}>Cerrar</button>
        </p>
      )}
      {vista === 'inicio' && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          <VistaInicio ir={ir} />
        </Suspense>
      )}

      {vista === 'contenedores' && (
        <Suspense fallback={<p className="vista">{t('Cargando contenedores…')}</p>}>
          <VistaContenedores />
        </Suspense>
      )}

      {(vista === 'operador' || vista === 'centro') && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          {vista === 'operador' ? <VistaOperador /> : <VistaCentro />}
        </Suspense>
      )}

      {vista === 'rutas' && (
        <Suspense fallback={<p className="vista">{t('Cargando rutas…')}</p>}>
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
          onRevision={datos.revisar}
          onPedir={pedir}
          verEnMapa={verEnMapa}
          ir={ir}
        />
      )}
      {vista === 'camara' && <VistaCamara />}
      {vista === 'celular' && <VistaCelular sala={salaDeUrl()} />}
      {vista === 'panel' && (
        <Suspense fallback={<p className="vista">Cargando panel…</p>}>
          <VistaPanel />
        </Suspense>
      )}
      {vista === 'datos' && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          <VistaDatos />
        </Suspense>
      )}
      {vista === 'ideas' && <VistaIdeas />}
      {vista === 'recolector' && (
        <VistaRecolector deptos={deptos} solicitudes={solicitudes} onResponder={responder} onPublicar={publicar} />
      )}
    </div>
  )
}
