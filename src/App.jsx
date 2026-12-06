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
import SiFalla from './components/SiFalla.jsx'
import { t, useIdioma } from './i18n/idioma.js'

// Entrada pública (landing) y CICLO MAPS (buscar tu zona).
const VistaLanding = lazy(() => import('./views/VistaLanding.jsx'))
const VistaInicio = lazy(() => import('./views/VistaInicio.jsx'))
// Panel de gestión: menú lateral con rutas, contenedores, recolección, centro, reportes, escáner y datos.
const PanelGestion = lazy(() => import('./gestion/PanelGestion.jsx'))

// Pantallas públicas o del prototipo anterior que se abren a pantalla completa.
const SUELTAS = ['inicio', 'mapas', 'mapa', 'detector', 'camara', 'ideas', 'recolector']

// Enlaces de antes (QR, NFC, README): siguen funcionando y abren la sección del panel.
const ALIAS = { rutas: 'rutas', contenedores: 'contenedores', operador: 'recoleccion', centro: 'centro', panel: 'escaner', datos: 'datos' }

// El celular entra con `#celular=CODIGO` desde el QR del panel.
const salaDeUrl = () => window.location.hash.match(/^#celular=([a-z0-9]{8,16})$/)?.[1]

// Devuelve 'celular', una pantalla suelta o 'gestion/<seccion>'.
const vistaDeUrl = () => {
  if (salaDeUrl()) return 'celular'
  // `#mapas?q=Equipetrol`: la parte después de ? es para la vista, no cambia cuál se abre.
  const id = window.location.hash.slice(1).split('?')[0]
  if (id === 'gestion') return 'gestion/resumen'
  if (id.startsWith('gestion/')) return id
  if (ALIAS[id]) return `gestion/${ALIAS[id]}`
  return SUELTAS.includes(id) ? id : 'inicio'
}

export default function App() {
  useIdioma()
  const [vista, setVista] = useState(vistaDeUrl)
  const enGestion = vista.startsWith('gestion/')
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
    <SiFalla key={vista}>
    <div className="pagina">
      {vista !== 'celular' && !enGestion && (
        <nav className="barra">
          <button type="button" className="marca" onClick={() => { setInicio(null); ir('inicio') }}>CICLO</button>
          <div>
            <button type="button" aria-current={vista === 'inicio' ? 'page' : undefined} onClick={() => ir('inicio')}>{t('Inicio')}</button>
            <button type="button" aria-current={vista === 'mapas' ? 'page' : undefined} onClick={() => ir('mapas')}>{t('CICLO MAPS')}</button>
            <button type="button" aria-current={vista === 'detector' ? 'page' : undefined} onClick={() => ir('detector')}>{t('Detector')}</button>
            <button type="button" onClick={() => ir('gestion')}>{t('Panel de gestión')}</button>
            {vista === 'recolector' && pendientes > 0 && <b>{pendientes}</b>}
          </div>
          <SelectorIdioma />
          <EstadoConexion conexion={datos.conexion} pendientes={datos.pendientesDeEnvio} />
        </nav>
      )}
      {enGestion && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          <PanelGestion seccion={vista.slice(8)} ir={ir} munis={munis} conexion={datos.conexion} pendientes={datos.pendientesDeEnvio} />
        </Suspense>
      )}
      {datos.aviso && (
        <p className="alerta aviso-global" role="alert">
          {datos.aviso} <button type="button" onClick={datos.cerrarAviso}>Cerrar</button>
        </p>
      )}
      {vista === 'inicio' && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          <VistaLanding ir={ir} />
        </Suspense>
      )}
      {vista === 'mapas' && (
        <Suspense fallback={<p className="vista">{t('Cargando…')}</p>}>
          <VistaInicio ir={ir} />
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
      {vista === 'ideas' && <VistaIdeas />}
      {vista === 'recolector' && (
        <VistaRecolector deptos={deptos} solicitudes={solicitudes} onResponder={responder} onPublicar={publicar} />
      )}
    </div>
    </SiFalla>
  )
}
