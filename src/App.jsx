import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import BoliviaMap from './map/BoliviaMap.jsx'
import {
  MATERIALES,
  RECOLECTORES,
  bs,
  compraAlguno,
  nombreMaterial,
} from './data/recolectores.js'

const TODOS = new Set(MATERIALES.map((m) => m.id))

export default function App() {
  const [deptos, setDeptos] = useState(null)
  const [munis, setMunis] = useState(null)
  const [error, setError] = useState('')
  const [depto, setDepto] = useState(null)
  const [zona, setZona] = useState(null)
  const [hoverDepto, setHoverDepto] = useState(null)
  const [hoverZona, setHoverZona] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [activos, setActivos] = useState(TODOS)
  const [propios, setPropios] = useState([])
  const [rol, setRol] = useState(null)

  useEffect(() => {
    let vivo = true
    Promise.all([
      fetch('/geo/departamentos.geojson').then((r) => r.json()),
      fetch('/geo/municipios.geojson').then((r) => r.json()),
    ])
      .then(([d, m]) => {
        if (!vivo) return
        setDeptos(d)
        setMunis(m)
      })
      .catch(() => {
        if (vivo) setError('No se pudo leer el mapa.')
      })
    return () => {
      vivo = false
    }
  }, [])

  const munisDepto = useMemo(() => {
    if (!depto || !munis) return null
    return {
      type: 'FeatureCollection',
      features: munis.features.filter((f) => f.properties.nombre_dep === depto),
    }
  }, [depto, munis])

  const catalogo = useMemo(() => [...RECOLECTORES, ...propios], [propios])

  const enDepto = useMemo(
    () => catalogo.filter((r) => r.departamento === depto && compraAlguno(r, activos)),
    [catalogo, depto, activos],
  )

  const visibles = useMemo(
    () => (zona ? enDepto.filter((r) => r.zona === zona) : enDepto),
    [enDepto, zona],
  )

  const seleccionado = visibles.find((r) => r.id === selectedId) ?? null

  function entrar(nombre) {
    setDepto(nombre)
    setZona(null)
    setSelectedId(null)
    setHoverZona(null)
  }

  function volver() {
    setDepto(null)
    setZona(null)
    setSelectedId(null)
    setHoverZona(null)
    setActivos(TODOS)
  }

  function elegirZona(nombre) {
    setZona((actual) => (actual === nombre ? null : nombre))
    setSelectedId(null)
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

  const conteoZona = (nombre) => enDepto.filter((r) => r.zona === nombre).length

  function publicar(punto) {
    const feature = deptos?.features.find((f) => f.properties.nombre_dep === punto.departamento)
    const centro = feature ? L.geoJSON(feature).getBounds().getCenter() : L.latLng(-17.39, -66.16)
    const id = `propio-${Date.now()}`
    setPropios((lista) => [
      ...lista,
      {
        id,
        nombre: punto.nombre,
        departamento: punto.departamento,
        zona: punto.departamento === 'Cochabamba' ? 'Cochabamba' : punto.departamento,
        etiqueta: punto.departamento === 'Cochabamba' ? 'Cercado' : punto.departamento,
        lat: centro.lat + lista.length * 0.015,
        lng: centro.lng + lista.length * 0.015,
        transporte: punto.transporte,
        precios: punto.precios,
      },
    ])
    setDepto(punto.departamento)
    setZona(null)
    setSelectedId(id)
    document.getElementById('mapa')?.scrollIntoView({ behavior: 'smooth' })
  }

  function verQuienCompra(departamento, material) {
    setActivos(new Set([material]))
    setDepto(departamento)
    setZona(null)
    setSelectedId(null)
    document.getElementById('mapa')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="pagina">
      <header className="hero" id="mapa">
      <div className="frame">
        {deptos ? (
          <BoliviaMap
            deptos={deptos}
            munisDepto={munisDepto}
            depto={depto}
            zona={zona}
            puntos={visibles}
            base={enDepto}
            activos={activos}
            selectedId={seleccionado?.id ?? null}
            onDepto={entrar}
            onHoverDepto={setHoverDepto}
            onZona={elegirZona}
            onHoverZona={setHoverZona}
            onPunto={setSelectedId}
          />
        ) : (
          <div className="loading">
            <span>Cachivache</span>
            <p>{error || 'Armando el mapa de Bolivia…'}</p>
          </div>
        )}

        <aside className="panel">
          <div className="stamp">seco</div>
          <p className="eyebrow">{depto ? depto : hoverDepto || 'Bolivia'}</p>
          <h1>Cachivache</h1>

          {!depto && (
            <ol className="steps">
              <li>
                <span>01</span>
                Material seco. Cartón, vidrio, botellas.
              </li>
              <li>
                <span>02</span>
                Toca tu departamento.
              </li>
              <li>
                <span>03</span>
                Ahí ves quién compra, si tiene transporte y a cuánto.
              </li>
            </ol>
          )}

          {depto && (
            <div className="depto-head">
              <button type="button" className="back" onClick={volver}>
                Bolivia
              </button>
              <h2>{zona || depto}</h2>
              <p className="hint">
                {depto !== 'Cochabamba'
                  ? 'Todavía no hay recolectores cargados.'
                  : zona
                    ? conteoZona(zona)
                      ? `${conteoZona(zona)} ${conteoZona(zona) === 1 ? 'punto' : 'puntos'} en esta zona.`
                      : 'En esta zona todavía no hay puntos.'
                    : `${enDepto.length} puntos en el eje. Toca una zona.`}
              </p>
              {hoverZona && hoverZona !== zona && (
                <p className="hover-zona">{hoverZona}</p>
              )}
            </div>
          )}

          <div className="chips" role="group" aria-label="Materiales secos">
            {MATERIALES.map((m) => {
              const on = activos.has(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  className={on ? 'chip on' : 'chip'}
                  style={{ '--tinta': m.tinta }}
                  onClick={() => toggleMaterial(m.id)}
                  aria-pressed={on}
                >
                  <i />
                  {m.nombre}
                </button>
              )
            })}
          </div>

          {depto === 'Cochabamba' && (
            <div className="leyenda en-panel">
              <span className="tag-demo con">Pasa a recoger</span>
              <span className="tag-demo sin">Tú llevas</span>
            </div>
          )}

          {depto === 'Cochabamba' && !seleccionado && (
            <ul className="lista">
              {visibles.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)}>
                    <strong>{r.nombre}</strong>
                    <em>
                      {r.etiqueta}
                      {r.transporte ? ' · pasa a recoger' : ' · tú llevas'}
                    </em>
                  </button>
                </li>
              ))}
              {!visibles.length && <li className="vacio">Nada con esos materiales.</li>}
            </ul>
          )}

          {seleccionado && (
            <Ficha
              recolector={seleccionado}
              onClose={() => setSelectedId(null)}
            />
          )}

          <p className="nota">
            Puntos de muestra. Las tiendas no son reales. Límites de referencia, no definen jurisdicción.
          </p>
        </aside>

      </div>
      <button
        type="button"
        className="bajar"
        onClick={() => document.getElementById('entrar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        Sigue bajando
      </button>
      </header>

      <section className="abajo" id="entrar">
        <h2>El material seco tiene precio.</h2>
        <p className="lead">
          Cartón, vidrio, botellas, papel y metal. En el mapa eliges el departamento.
          Abajo entras según lo que haces hoy.
        </p>
        <ul className="datos">
          <li>
            <strong>9</strong>
            <span>departamentos. Toca uno y se abre.</span>
          </li>
          <li>
            <strong>10</strong>
            <span>puntos de muestra en el eje de Cochabamba.</span>
          </li>
          <li>
            <strong>Bs/kg</strong>
            <span>precio, tienda y si hay transporte.</span>
          </li>
        </ul>
        <div className="puertas">
          <button
            type="button"
            className={rol === 'recolector' ? 'puerta on' : 'puerta'}
            onClick={() => setRol((actual) => (actual === 'recolector' ? null : 'recolector'))}
          >
            <em>Tengo tienda</em>
            <strong>Entrar como recolector</strong>
            <p>Publica tu punto, si pasas a recoger y a cuánto pagas el kilo.</p>
          </button>
          <button
            type="button"
            className={rol === 'recicladora' ? 'puerta on' : 'puerta'}
            onClick={() => setRol((actual) => (actual === 'recicladora' ? null : 'recicladora'))}
          >
            <em>Tengo material</em>
            <strong>Entrar como recicladora</strong>
            <p>Botellas, cartón o vidrio. Ves quién compra en tu departamento.</p>
          </button>
        </div>
        {rol === 'recolector' && <FormaRecolector deptos={deptos} onPublicar={publicar} />}
        {rol === 'recicladora' && <FormaRecicladora onVer={verQuienCompra} />}
      </section>
    </div>
  )
}

function FormaRecolector({ deptos, onPublicar }) {
  const nombres = deptos?.features.map((f) => f.properties.nombre_dep) ?? ['Cochabamba']
  const [nombre, setNombre] = useState('')
  const [departamento, setDepartamento] = useState('Cochabamba')
  const [transporte, setTransporte] = useState(true)
  const [precios, setPrecios] = useState({ pet: '2.00', carton: '0.70', vidrio: '0.40', papel: '', metal: '' })
  const [aviso, setAviso] = useState('')

  function enviar(event) {
    event.preventDefault()
    const limpios = {}
    for (const [id, valor] of Object.entries(precios)) {
      const n = Number(String(valor).replace(',', '.'))
      if (valor !== '' && Number.isFinite(n) && n > 0) limpios[id] = n
    }
    if (!nombre.trim() || !Object.keys(limpios).length) {
      setAviso('Escribe la tienda y al menos un precio.')
      return
    }
    onPublicar({ nombre: nombre.trim(), departamento, transporte, precios: limpios })
    setAviso('Listo. Tu punto quedó en el mapa.')
    setNombre('')
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <label>
        Nombre de la tienda
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Acopio del valle" />
      </label>
      <label>
        Departamento
        <select value={departamento} onChange={(e) => setDepartamento(e.target.value)}>
          {nombres.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={transporte} onChange={(e) => setTransporte(e.target.checked)} />
        Tengo transporte y paso a recoger
      </label>
      <div className="precios-form">
        {MATERIALES.map((m) => (
          <label key={m.id}>
            {m.nombre}
            <input
              inputMode="decimal"
              value={precios[m.id]}
              placeholder="Bs/kg"
              onChange={(e) => setPrecios((actual) => ({ ...actual, [m.id]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      <button className="publicar" type="submit">Publicar punto</button>
      {aviso && <p className="listo">{aviso}</p>}
    </form>
  )
}

function FormaRecicladora({ onVer }) {
  const [material, setMaterial] = useState('pet')
  return (
    <form
      className="formulario"
      onSubmit={(event) => {
        event.preventDefault()
        onVer('Cochabamba', material)
      }}
    >
      <label>
        Qué tengo para vender
        <select value={material} onChange={(e) => setMaterial(e.target.value)}>
          {MATERIALES.map((m) => (
            <option key={m.id} value={m.id}>{m.nombre}</option>
          ))}
        </select>
      </label>
      <button className="ver" type="submit">Ver quién compra en Cochabamba</button>
    </form>
  )
}

function Ficha({ recolector, onClose }) {
  const filas = Object.entries(recolector.precios)
  return (
    <article className="ficha">
      <header>
        <p>Demo</p>
        <button type="button" onClick={onClose} aria-label="Cerrar ficha">
          Cerrar
        </button>
      </header>
      <h3>{recolector.nombre}</h3>
      <p className="donde">
        {recolector.etiqueta} · {recolector.departamento}
      </p>
      <p className={recolector.transporte ? 'viaje si' : 'viaje no'}>
        {recolector.transporte ? 'Tiene transporte. Pasa a recoger.' : 'Sin transporte. Tú llevas el material.'}
      </p>
      <dl>
        {filas.map(([id, precio]) => (
          <div key={id}>
            <dt>{nombreMaterial(id)}</dt>
            <dd>Bs {bs(precio)} /kg</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
