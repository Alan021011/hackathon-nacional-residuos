import { useMemo, useState } from 'react'
import BoliviaMap from '../map/BoliviaMap.jsx'
import Ficha from '../components/Ficha.jsx'
import { MATERIALES, RECOLECTORES, compraAlguno } from '../data/recolectores.js'
import { SITIOS } from '../data/sitios.js'
import Recibe from '../components/Recibe.jsx'

const TODOS = new Set(MATERIALES.map((m) => m.id))

const CAPAS = {
  todos: { titulo: 'Todos', palabra: ['punto', 'puntos'] },
  recolectores: { titulo: 'Recolectores', palabra: ['recolector', 'recolectores'] },
  plantas: { titulo: 'Plantas', tipo: 'planta', palabra: ['planta', 'plantas'] },
  cajas: { titulo: 'Cajas', tipo: 'caja', palabra: ['caja', 'cajas'] },
}

const CLASE_TIPO = { planta: 'Planta de reciclaje', caja: 'Caja de reciclaje' }

export default function VistaMapa({ deptos, munis, error, catalogo, inicio, onPedir, ir }) {
  const [depto, setDepto] = useState(inicio?.depto ?? null)
  const [capa, setCapa] = useState(inicio?.capa ?? 'todos')
  const [zona, setZona] = useState(null)
  const [hoverDepto, setHoverDepto] = useState(null)
  const [hoverZona, setHoverZona] = useState(null)
  const [selectedId, setSelectedId] = useState(inicio?.id ?? null)
  const [activos, setActivos] = useState(TODOS)
  const [cerca, setCerca] = useState(false)

  const munisDepto = useMemo(() => {
    if (!depto || !munis) return null
    return {
      type: 'FeatureCollection',
      features: munis.features.filter((f) => f.properties.nombre_dep === depto),
    }
  }, [depto, munis])

  const enDepto = useMemo(() => {
    const sinFiltro = activos.size === TODOS.size
    const recolectores = catalogo.filter((r) => compraAlguno(r, activos))
    const sitios = SITIOS.filter((p) => sinFiltro || p.recibe.some((m) => activos.has(m)))
    const lista =
      capa === 'recolectores'
        ? recolectores
        : capa === 'todos'
          ? [...sitios, ...recolectores]
          : sitios.filter((p) => p.tipo === CAPAS[capa].tipo)
    return lista.filter((r) => r.departamento === depto)
  }, [catalogo, depto, activos, capa])

  const visibles = useMemo(
    () => (zona ? enDepto.filter((r) => r.zona === zona) : enDepto),
    [enDepto, zona],
  )

  const seleccionado = visibles.find((r) => r.id === selectedId) ?? null

  function limpiar() {
    setZona(null)
    setSelectedId(null)
    setHoverZona(null)
    setCerca(false)
  }

  function entrar(nombre) {
    setDepto(nombre)
    limpiar()
  }

  function volver() {
    setDepto(null)
    limpiar()
    setActivos(TODOS)
  }

  function cambiarCapa(nueva) {
    setCapa(nueva)
    limpiar()
  }

  function toggleMaterial(id) {
    setActivos((actual) => {
      const siguiente = new Set(actual)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
    setSelectedId(null)
  }

  const { palabra } = CAPAS[capa]
  const cuenta = (n) => `${n} ${palabra[n === 1 ? 0 : 1]}`

  function pista() {
    if (!enDepto.length && depto !== 'Cochabamba') return 'Todavía no hay puntos cargados.'
    if (!zona && depto === 'Cochabamba') return `${cuenta(enDepto.length)}. Acércate: salen los carros basureros.`
    if (!zona) return `${cuenta(enDepto.length)}. Toca una zona.`
    const n = visibles.length
    return n ? `${cuenta(n)} en esta zona.` : 'En esta zona todavía no hay puntos.'
  }

  return (
    <div className="hero">
      <div className="frame">
        {deptos ? (
          <BoliviaMap
            deptos={deptos}
            munisDepto={munisDepto}
            depto={depto}
            zona={zona}
            puntos={visibles}
            base={enDepto}
            palabra={palabra}
            activos={activos}
            selectedId={seleccionado?.id ?? null}
            onDepto={entrar}
            onHoverDepto={setHoverDepto}
            onZona={(nombre) => { setZona((a) => (a === nombre ? null : nombre)); setSelectedId(null) }}
            onHoverZona={setHoverZona}
            onPunto={setSelectedId}
            cerca={cerca}
          />
        ) : (
          <div className="loading">
            <span>Cachivache</span>
            <p>{error || 'Armando el mapa de Bolivia…'}</p>
          </div>
        )}

        <aside className="panel">
          <p className="eyebrow">{depto || hoverDepto || 'Bolivia'}</p>
          {!depto ? (
            <>
              <h1>¿Dónde va tu material?</h1>
              <ol className="steps">
                <li><span>01</span>Toca tu departamento. Empezamos por Cochabamba.</li>
                <li><span>02</span>Elige recolectores o plantas de reciclaje.</li>
                <li><span>03</span>Mira quién recibe, a cuánto y si pasa a recoger.</li>
              </ol>
              <button type="button" className="publicar" onClick={() => entrar('Cochabamba')}>
                Ver Cochabamba
              </button>
            </>
          ) : (
            <div className="depto-head">
              <button type="button" className="back" onClick={volver}>Bolivia</button>
              <h2>{zona || depto}</h2>
              <p className="hint">{pista()}</p>
              {hoverZona && hoverZona !== zona && <p className="hover-zona">{hoverZona}</p>}
              <div className="capas" role="group" aria-label="Qué mostrar">
                {Object.entries(CAPAS).map(([id, c]) => (
                  <button key={id} type="button" aria-pressed={capa === id} onClick={() => cambiarCapa(id)}>
                    {c.titulo}
                  </button>
                ))}
              </div>
              {!zona && !seleccionado && visibles.length > 0 && (
                <button type="button" className="secundario" onClick={() => setCerca((v) => !v)}>
                  {cerca ? 'Ver todo el departamento' : '🔍 Ver los puntos de cerca'}
                </button>
              )}
            </div>
          )}

          <div className="chips" role="group" aria-label="Materiales secos">
            {MATERIALES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={activos.has(m.id) ? 'chip on' : 'chip'}
                style={{ '--tinta': m.tinta }}
                onClick={() => toggleMaterial(m.id)}
                aria-pressed={activos.has(m.id)}
              >
                <i />
                {m.nombre}
              </button>
            ))}
          </div>

          {depto && !seleccionado && (
            <ul className="lista">
              {visibles.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)}>
                    <strong>{r.nombre}</strong>
                    <em>
                      {CLASE_TIPO[r.tipo] ?? 'Recolector'} · {r.etiqueta}
                      {!r.tipo && (r.transporte ? ' · pasa a recoger' : ' · tú llevas')}
                    </em>
                    <Recibe ids={r.recibe ?? Object.keys(r.precios)} />
                  </button>
                </li>
              ))}
              {!visibles.length && <li className="vacio">Nada con esos materiales.</li>}
            </ul>
          )}

          {seleccionado && <Ficha punto={seleccionado} onClose={() => setSelectedId(null)} onPedir={onPedir} />}

          <p className="nota">
            Puntos de muestra: tiendas, plantas, cajas, horarios y precios no son reales. Límites de referencia.
          </p>
        </aside>
      </div>

      <section className="abajo">
        <h2>¿Qué quieres hacer?</h2>
        <p className="lead">Hoy hay {RECOLECTORES.length} recolectores de muestra en el eje de Cochabamba.</p>
        <div className="puertas">
          <button type="button" className="puerta" onClick={() => ir('detector')}>
            <em>Tengo material</em>
            <strong>Identificar con foto</strong>
            <p>La IA sugiere qué es, tú confirmas y ves quién lo compra.</p>
          </button>
          <button type="button" className="puerta" onClick={() => ir('ideas')}>
            <em>Quiero aprender</em>
            <strong>Ideas y técnicas</strong>
            <p>Compost, arena para gato de papel y formas de reutilizar.</p>
          </button>
          <button type="button" className="puerta" onClick={() => ir('recolector')}>
            <em>Tengo tienda</em>
            <strong>Soy recolector</strong>
            <p>Revisa solicitudes de recojo y publica tus precios.</p>
          </button>
        </div>
      </section>
    </div>
  )
}
