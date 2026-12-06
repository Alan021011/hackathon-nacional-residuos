// Panel de gestión de CICLO: una sola ventana con menú lateral para quien opera el servicio
// (municipio, empresa de aseo, operador, centro). CICLO MAPS queda aparte, para vecinos.
import { Suspense, lazy, useEffect, useState } from 'react'
import Icono from '../components/Icono.jsx'
import SelectorIdioma from '../components/SelectorIdioma.jsx'
import EstadoConexion from '../components/EstadoConexion.jsx'
import SiFalla from '../components/SiFalla.jsx'
import { locale, t } from '../i18n/idioma.js'
import './gestion.css'

const ResumenGestion = lazy(() => import('./ResumenGestion.jsx'))
const ReportesVecinos = lazy(() => import('./ReportesVecinos.jsx'))
const VistaRutas = lazy(() => import('../views/VistaRutas.jsx'))
const VistaContenedores = lazy(() => import('../views/VistaContenedores.jsx'))
const VistaOperador = lazy(() => import('../views/VistaOperador.jsx'))
const VistaCentro = lazy(() => import('../views/VistaCentro.jsx'))
const VistaPanel = lazy(() => import('../views/VistaPanel.jsx'))
const VistaDatos = lazy(() => import('../views/VistaDatos.jsx'))

// [id, ícono, nombre, qué se ve]
export const SECCIONES = [
  ['resumen', 'panel', 'Resumen', 'Lo que pasa hoy en la operación, en vivo'],
  ['rutas', 'ruta', 'Rutas y camiones', ''],
  ['contenedores', 'bote', 'Contenedores', 'Nivel de cada contenedor y alertas de recojo, en vivo'],
  ['recoleccion', 'camion', 'Recolección', 'Ruta del operador y revisión del contenido con foto'],
  ['centro', 'hoja', 'BioCentro', 'Lo que llega, lo que se acepta y en qué se convierte: abono, energía, alimento animal y más'],
  ['reportes', 'reclamo', 'Reportes de vecinos', 'Lo que informan los vecinos desde CICLO MAPS'],
  ['escaner', 'sensor', 'Escáner en vivo', 'La cámara del celular revisa qué entra a cada lote'],
  ['datos', 'reporte', 'Datos e IA', 'Qué guardamos, dónde usamos IA, qué falta probar y cuánto cuesta'],
]

// Pantallas del prototipo anterior: siguen disponibles, fuera del recorrido principal.
const OTRAS = [
  ['mapa', 'Mapa de recicladores'],
  ['detector', 'Detector de materiales'],
  ['camara', 'Cámara'],
  ['recolector', 'Recolector'],
  ['ideas', 'Ideas de reúso'],
]

function Reloj() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <>
      <span className="g-dato">{ahora.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      <span className="g-dato g-hora">{ahora.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}</span>
    </>
  )
}

export default function PanelGestion({ seccion, ir, munis, conexion, pendientes }) {
  const actual = SECCIONES.find(([id]) => id === seccion) ?? SECCIONES[0]
  const [id, icono, nombre, nota] = actual
  const [abierto, setAbierto] = useState(false)

  useEffect(() => setAbierto(false), [id])

  const contenido = {
    resumen: <ResumenGestion ir={ir} />,
    rutas: <VistaRutas munis={munis} ir={ir} incrustado />,
    contenedores: <VistaContenedores />,
    recoleccion: <VistaOperador />,
    centro: <VistaCentro />,
    reportes: <ReportesVecinos ir={ir} />,
    escaner: <VistaPanel />,
    datos: <VistaDatos />,
  }[id]

  return (
    <div className={`gestion g-${id}`}>
      <aside className="g-menu" data-abierto={abierto || undefined}>
        <div className="g-marca">
          <button type="button" onClick={() => ir('gestion')} aria-label={t('Resumen')}>
            <span><Icono nombre="hoja" tam={22} /></span>
            <div><strong>CICLO</strong><small>{t('Gestión de residuos')}</small></div>
          </button>
          <button type="button" className="g-hamburguesa" aria-expanded={abierto} aria-controls="g-secciones" onClick={() => setAbierto((v) => !v)}>
            <Icono nombre={abierto ? 'volver' : 'estadistica'} />
            <span>{t(nombre)}</span>
          </button>
        </div>

        <nav id="g-secciones" className="g-secciones" aria-label={t('Secciones del panel')}>
          {SECCIONES.map(([s, ic, n]) => (
            <button key={s} type="button" aria-current={s === id ? 'page' : undefined} onClick={() => ir(s === 'resumen' ? 'gestion' : `gestion/${s}`)}>
              <Icono nombre={ic} />{t(n)}
            </button>
          ))}
          <details className="g-otras">
            <summary>{t('Otras herramientas')}</summary>
            {OTRAS.map(([s, n]) => (
              <button key={s} type="button" onClick={() => ir(s)}>{t(n)}</button>
            ))}
          </details>
        </nav>

        <div className="g-pie">
          <button type="button" className="g-publico" onClick={() => ir('mapas')}>
            <Icono nombre="mapa" />{t('Ver CICLO MAPS')}
          </button>
          <div className="g-ajustes">
            <SelectorIdioma />
            <EstadoConexion conexion={conexion} pendientes={pendientes} />
          </div>
        </div>
      </aside>

      <div className="g-cuerpo">
        {id !== 'rutas' && (
          <header className="g-cabeza">
            <div className="g-titulo">
              <h1><Icono nombre={icono} tam={20} />{t(nombre)}</h1>
              {nota && <p>{t(nota)}</p>}
            </div>
            <span className="g-simulacion" title={t('El peso se simula con NFC; contenedores, rutas y centro son de ejemplo.')}>● {t('Demostración')}</span>
            <Reloj />
          </header>
        )}
        <div className="g-contenido">
          <SiFalla key={id}>
            <Suspense fallback={<p className="g-cargando">{t('Cargando…')}</p>}>{contenido}</Suspense>
          </SiFalla>
        </div>
      </div>
    </div>
  )
}
