// Página de entrada de CICLO: muestra qué se puede hacer (camiones en tu zona, detectar un residuo,
// contenedores en vivo, dónde reciclar, reportar) y a quién beneficia. Lleva a CICLO MAPS, al detector y al panel.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import Icono from '../components/Icono.jsx'
import { useContenedores } from '../datos/useContenedores.js'
import { CAPAS, RUTAS_SCZ } from '../data/catalogo.js'
import { DESTINOS } from '../data/valorizacion.js'
import { estadoRuta, prepararRuta } from '../lib/camiones.js'
import { idioma, locale, t, useIdioma } from '../i18n/idioma.js'
import './landing.css'

const MapaPublico3d = lazy(() => import('../map/MapaPublico3d.jsx'))
const RUTAS = RUTAS_SCZ.rutas.map(prepararRuta)
const CAPAS_MAPA = new Set(['camion', 'ciclo'])
const SIN_LUGARES = []
const colorDe = (tipo) => CAPAS.find((c) => c.id === tipo)?.color ?? '#475569'

// Reloj de muestra: lunes desde las 20:15 (turno de noche, 4 camiones en el centro), 10 veces más rápido.
// Da la vuelta cada 2 horas simuladas para que siempre haya camiones trabajando.
const ACELERA = 10
const VUELTA_MS = 2 * 3600 * 1000
function useRelojMuestra() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const d = new Date()
    d.setDate(d.getDate() + ((1 - d.getDay() + 7) % 7))
    d.setHours(20, 15, 0, 0)
    const base = d.getTime()
    const real = Date.now()
    const tic = () => setAhora(new Date(base + (((Date.now() - real) * ACELERA) % VUELTA_MS)))
    tic()
    const id = setInterval(tic, 500)
    return () => clearInterval(id)
  }, [])
  return ahora
}
const VISTA_MAPA = { center: [-63.1835, -17.7815], zoom: 13.4 }

function texto(nodo, valor) {
  const el = document.createElement(nodo)
  el.textContent = valor
  return el
}
function popupLugar(l) {
  const div = document.createElement('div')
  div.className = 'popup-ciclo'
  div.append(texto('b', t(l.nombre)), document.createElement('br'), texto('span', t(l.referencia ?? '')))
  return div
}
function popupCamion(r) {
  const div = document.createElement('div')
  div.className = 'popup-ciclo'
  div.append(texto('small', t('Camión simulado')), document.createElement('br'), texto('b', `${r.id} · ${t(r.nombre)}`), document.createElement('br'), texto('span', t('La posición se calcula con el horario; no es GPS.')))
  return div
}

const FUNCIONES = [
  ['camion', 'Camiones en tu zona', 'Mira qué días y a qué hora pasa el recojo por tu calle, y cuánto falta para que llegue el camión.', 'Ver mi zona', 'mapas'],
  ['bote', 'Contenedores en vivo', 'Los contenedores de CICLO avisan cuánto están llenos: verde con espacio, amarillo llenándose, rojo listo para recoger.', 'Ver contenedores', 'mapas'],
  ['camara', 'Detecta tu residuo', 'Toma una foto y la IA te sugiere qué material es y dónde llevarlo. La foto se revisa en tu celular y no se sube.', 'Abrir el detector', 'detector'],
  ['mapa', 'Dónde reciclar', 'Puntos limpios, recicladoras y centros de compost cerca de ti, con lo que recibe cada uno y de dónde sale el dato.', 'Buscar cerca', 'mapas'],
  ['reclamo', 'Reporta un problema', 'Contenedor lleno, basural o un camión que no pasó: avisa en dos toques, sin dar tus datos personales.', 'Reportar', 'mapas'],
  ['libro', 'Aprende a separar', '¿Pilas, aceite, vidrio roto? Una guía corta te dice cómo prepararlo y a dónde va cada cosa.', 'Ver la guía', 'mapas'],
]

const PASOS = [
  ['bote', 'El contenedor mide', 'Mercados y restaurantes depositan sus orgánicos. El contenedor registra cuánto se llena.'],
  ['alerta', 'Pide su recojo', 'Al llegar al 80%, CICLO crea una sola alerta y lo marca en el mapa.'],
  ['ruta', 'Una ruta para todos', 'Junta los contenedores que esperan en un solo recorrido, no un viaje por cada uno.'],
  ['hoja', 'Se convierte en algo útil', 'El operador revisa con una foto y el BioCentro lo transforma en abono, biogás, alimento animal y más.'],
]

const BENEFICIOS = [
  ['personal', 'Vecinos', ['Sabes cuándo sacar la basura y no la dejas en la calle.', 'Encuentras dónde llevar pilas, aceite o reciclables.', 'Avisas de un problema sin llamar a nadie.']],
  ['tienda', 'Mercados y restaurantes', ['Tus orgánicos se recogen cuando el contenedor se llena.', 'Nadie tiene que llamar ni usar una app.', 'Lo que botas se vuelve abono o energía, no basura del botadero.']],
  ['edificio', 'Municipio y empresa de aseo', ['Menos viajes vacíos: una ruta junta varios contenedores.', 'Alertas y reportes de vecinos en un solo panel.', 'Cifras de kg recogidos y recibidos para planificar.']],
  ['hoja', 'BioCentros de valorización', ['Reciben orgánicos pesados y revisados con foto.', 'Saben cuánto llega y cuánto se rechaza.', 'Menos plástico mezclado en el abono, el biogás y el alimento.']],
]

const HONESTO = [
  ['candado', 'Sin datos personales', 'No pedimos nombre, teléfono ni correo. Tu ubicación no se guarda.'],
  ['camara', 'La IA corre en tu equipo', 'Las fotos se revisan en el celular o la laptop. La IA sugiere y una persona decide.'],
  ['listo', 'Cada dato dice de dónde viene', 'Oficial, comunitario, ejemplo o simulado: cada punto del mapa lo indica.'],
]

const ESTADO = { normal: ['Con espacio', 'verde'], advertencia: ['Llenándose', 'ambar'], listo: ['Listo para recoger', 'rojo'] }
const num = (n) => n.toLocaleString(locale(), { maximumFractionDigits: 1 })

export default function VistaLanding({ ir }) {
  useIdioma()
  const [consulta, setConsulta] = useState('')
  const ahora = useRelojMuestra()
  const { panel } = useContenedores()
  const camiones = useMemo(() => RUTAS.map((r) => ({ ruta: r, ...estadoRuta(r, ahora) })).filter((c) => c.activa), [ahora])
  const enMovimiento = camiones.length

  function buscar(e) {
    e.preventDefault()
    const q = consulta.trim()
    ir(q ? `mapas?q=${encodeURIComponent(q)}` : 'mapas')
  }

  const hora = ahora.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

  return (
    <main className="landing">
      <section className="l-heroe">
        <div className="l-heroe-texto">
          <p className="l-antetitulo"><Icono nombre="hoja" />{t('CICLO · residuos en Bolivia')}</p>
          <h1>{t('Sabe cuándo pasa el camión, dónde va cada residuo y qué pasa después.')}</h1>
          <p className="l-bajada">
            {t('CICLO junta en un solo lugar los horarios de recojo, los contenedores, los puntos de reciclaje y una IA que te ayuda a separar. Gratis y sin registrarte.')}
          </p>
          <form className="l-buscar" role="search" onSubmit={buscar}>
            <label htmlFor="l-zona">{t('¿Dónde vives?')}</label>
            <div>
              <input id="l-zona" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder={t('Barrio y ciudad, por ejemplo Equipetrol, Santa Cruz')} autoComplete="off" />
              <button type="submit"><Icono nombre="lupa" />{t('Ver mi zona')}</button>
            </div>
          </form>
          <div className="l-acciones">
            <button type="button" className="l-boton-claro" onClick={() => ir('detector')}><Icono nombre="camara" />{t('Detectar un residuo')}</button>
          </div>
        </div>

        <figure className="l-mapa">
          <div className="l-mapa-caja">
            <Suspense fallback={<div className="mapa-publico mapa-cargando">{t('Cargando mapa…')}</div>}>
              <MapaPublico3d
                key={idioma()}
                lugares={SIN_LUGARES}
                punto={null}
                capas={CAPAS_MAPA}
                foco={null}
                camiones={camiones}
                rutas={RUTAS}
                modo3d
                vistaInicial={VISTA_MAPA}
                colorDe={colorDe}
                crearPopup={popupLugar}
                crearPopupCamion={popupCamion}
              />
            </Suspense>
            <span className="l-en-vivo"><i />{t(enMovimiento === 1 ? '{n} camión en servicio' : '{n} camiones en servicio', { n: enMovimiento })}</span>
          </div>
          <figcaption>
            {t('Simulación en Santa Cruz: lunes {h}, {x} veces más rápido. Rutas y camiones de ejemplo; la posición se calcula con el horario, no es GPS.', { h: hora, x: ACELERA })}
          </figcaption>
        </figure>
      </section>

      <section className="l-seccion" aria-labelledby="l-funciones">
        <p className="l-antetitulo">{t('Qué puedes hacer')}</p>
        <h2 id="l-funciones">{t('Todo lo que necesitas sobre tu basura, en un mapa')}</h2>
        <ul className="l-funciones">
          {FUNCIONES.map(([icono, titulo, desc, accion, destino]) => (
            <li key={titulo}>
              <span className="l-icono"><Icono nombre={icono} tam={26} /></span>
              <h3>{t(titulo)}</h3>
              <p>{t(desc)}</p>
              <button type="button" onClick={() => ir(destino)}>{t(accion)} <span aria-hidden="true">→</span></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-seccion l-vivo" aria-labelledby="l-vivo">
        <div className="l-vivo-texto">
          <p className="l-antetitulo">{t('En vivo')}</p>
          <h2 id="l-vivo">{t('Contenedores que avisan solos cuando están llenos')}</h2>
          <p>{t('Cada depósito suma peso. Al 80% el contenedor pide su recojo y aparece en la ruta del operador. En la demo, el peso se simula tocando una etiqueta NFC.')}</p>
          {panel && (
            <dl className="l-cifras">
              <div><dt>{t('Contenedores conectados')}</dt><dd>{panel.contenedores.length}</dd></div>
              <div><dt>{t('Kg depositados')}</dt><dd>{num(panel.totales.depositadoKg)}</dd></div>
              <div><dt>{t('Kg recogidos')}</dt><dd>{num(panel.totales.recogidoKg)}</dd></div>
              <div><dt>{t('Kg recibidos para valorizar')}</dt><dd>{num(panel.totales.recibidoKg)}</dd></div>
            </dl>
          )}
          <button type="button" className="l-boton-oscuro" onClick={() => ir('mapas')}>{t('Abrir CICLO MAPS')}</button>
        </div>
        <ul className="l-botes" aria-label={t('Contenedores en vivo')}>
          {!panel && <li className="l-cargando">{t('Cargando contenedores…')}</li>}
          {[...(panel?.contenedores ?? [])].sort((a, b) => b.nivel - a.nivel).slice(0, 4).map((c) => {
            const [estado, tono] = ESTADO[c.estado] ?? ESTADO.normal
            const pct = Math.round(Math.min(c.nivel, 1) * 100)
            return (
              <li key={c.id} className={tono}>
                <div className="l-bote-nivel" aria-hidden="true"><i style={{ height: `${pct}%` }} /></div>
                <div>
                  <strong>{c.id}</strong>
                  <span>{t(c.nombre)}</span>
                  <em>{pct}% · {t(estado)}</em>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="l-seccion" aria-labelledby="l-como">
        <p className="l-antetitulo">{t('Así funciona CICLO')}</p>
        <h2 id="l-como">{t('De tu contenedor a abono y energía, sin llamadas ni planillas')}</h2>
        <ol className="l-pasos">
          {PASOS.map(([icono, titulo, desc], i) => (
            <li key={titulo}>
              <span className="l-paso-num">{i + 1}</span>
              <span className="l-icono"><Icono nombre={icono} tam={24} /></span>
              <h3>{t(titulo)}</h3>
              <p>{t(desc)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="l-seccion l-valor" aria-labelledby="l-valor">
        <p className="l-antetitulo">{t('BioCentro CICLO')}</p>
        <h2 id="l-valor">{t('Tus orgánicos no son basura: se convierten en seis cosas útiles')}</h2>
        <ul className="l-destinos">
          {DESTINOS.map((d) => (
            <li key={d.id}>
              <span className="l-icono"><Icono nombre={d.icono} tam={26} /></span>
              <h3>{t(d.nombre)}</h3>
              <p>{t(d.como)}</p>
              <strong>{t(d.producto)}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-seccion l-beneficios-fondo" aria-labelledby="l-beneficios">
        <p className="l-antetitulo">{t('Beneficios')}</p>
        <h2 id="l-beneficios">{t('Gana el barrio, gana quien recoge, gana el suelo')}</h2>
        <ul className="l-beneficios">
          {BENEFICIOS.map(([icono, quien, puntos]) => (
            <li key={quien}>
              <span className="l-icono"><Icono nombre={icono} tam={26} /></span>
              <h3>{t(quien)}</h3>
              <ul>{puntos.map((p) => <li key={p}>{t(p)}</li>)}</ul>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-seccion" aria-labelledby="l-honesto">
        <p className="l-antetitulo">{t('Datos honestos')}</p>
        <h2 id="l-honesto">{t('Claro sobre lo que es real y lo que es de ejemplo')}</h2>
        <ul className="l-honesto">
          {HONESTO.map(([icono, titulo, desc]) => (
            <li key={titulo}>
              <Icono nombre={icono} tam={24} />
              <div><h3>{t(titulo)}</h3><p>{t(desc)}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-final">
        <h2>{t('Empieza por tu barrio')}</h2>
        <p>{t('Busca tu zona y mira el servicio de recojo, los contenedores y dónde reciclar.')}</p>
        <div className="l-acciones">
          <button type="button" className="l-boton-claro" onClick={() => ir('mapas')}><Icono nombre="mapa" />{t('Abrir CICLO MAPS')}</button>
          <button type="button" className="l-boton-borde" onClick={() => ir('detector')}><Icono nombre="camara" />{t('Detectar un residuo')}</button>
        </div>
      </section>

      <footer className="l-pie">
        <p>{t('Fuentes: OpenStreetMap (ODbL), EMACRUZ, Gobierno Autónomo Municipal de Santa Cruz y la red CICLO. Rutas, camiones y contenedores de la demo son de ejemplo.')}</p>
        <p>{t('CICLO · prototipo para el Hackathon Nacional 2026')}</p>
      </footer>
    </main>
  )
}
