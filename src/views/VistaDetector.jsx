import { useEffect, useRef, useState } from 'react'
import { UMBRAL, clasificar } from '../ai/clasificador.js'
import { CLASES, clasePorId } from '../data/clases.js'
import { bs } from '../data/recolectores.js'
import { SITIOS } from '../data/sitios.js'
import PedirRecojo from '../components/PedirRecojo.jsx'
import Evaluacion from '../components/Evaluacion.jsx'

export default function VistaDetector({ catalogo, revisiones, onRevision, onPedir, verEnMapa, ir }) {
  const [foto, setFoto] = useState(null)
  const [estado, setEstado] = useState('vacio') // vacio | analizando | listo | error
  const [avance, setAvance] = useState(null)
  const [resultado, setResultado] = useState([])
  const [elegida, setElegida] = useState(null)
  const [confirmada, setConfirmada] = useState(null)
  const turno = useRef(0)

  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto) }, [foto])

  async function analizar(event) {
    const archivo = event.target.files?.[0]
    event.target.value = ''
    if (!archivo) return
    const miTurno = ++turno.current
    const url = URL.createObjectURL(archivo)
    setFoto(url)
    setEstado('analizando')
    setResultado([])
    setElegida(null)
    setConfirmada(null)
    setAvance(null)
    try {
      const salida = await clasificar(url, setAvance)
      if (miTurno !== turno.current) return
      setResultado(salida)
      setElegida(salida[0].puntaje >= UMBRAL ? salida[0].id : null)
      setEstado('listo')
    } catch (error) {
      console.error(error)
      if (miTurno === turno.current) setEstado('error')
    }
  }

  const sugerida = resultado[0]
  const dudosa = sugerida && (sugerida.puntaje < UMBRAL || sugerida.id === 'ninguno')
  const ia = sugerida ? { sugerida: sugerida.id, confianza: sugerida.puntaje } : null

  function confirmar() {
    setConfirmada(elegida)
    if (ia) onRevision({ ...ia, confirmada: elegida })
  }

  const clase = confirmada ? clasePorId(confirmada) : null
  const compradores = clase?.vendible
    ? catalogo
        .filter((r) => r.departamento === 'Cochabamba' && r.precios?.[confirmada])
        .sort((a, b) => b.precios[confirmada] - a.precios[confirmada])
    : []
  const sitios = clase ? SITIOS.filter((p) => p.recibe.includes(confirmada)) : []
  const aciertos = revisiones.filter((r) => r.sugerida === r.confirmada).length

  return (
    <section className="vista">
      <h2>¿Qué tienes en la mano?</h2>
      <p className="lead">Toma una foto de un solo material. La foto se analiza en tu dispositivo y no se sube a ningún servidor.</p>

      <label className="subir">
        <input type="file" accept="image/*" onChange={analizar} />
        {foto ? 'Cambiar foto' : 'Tomar o elegir foto'}
      </label>

      {foto && (
        <div className="tarjeta analisis">
          <img src={foto} alt="Material a identificar" />
          <div>
            {estado === 'analizando' && (
              <p role="status">
                {avance !== null && avance < 100
                  ? `Descargando el modelo (solo la primera vez): ${avance}%`
                  : 'Analizando la foto…'}
              </p>
            )}
            {estado === 'error' && (
              <p className="alerta" role="alert">
                No se pudo analizar con IA (sin conexión para descargar el modelo o formato no soportado). Elige el material a mano.
              </p>
            )}
            {estado === 'listo' && (
              <>
                <p className={dudosa ? 'alerta' : 'listo'}>
                  {dudosa ? 'La IA no está segura. Revisa y elige tú.' : `Parece: ${clasePorId(sugerida.id).nombre}`}
                </p>
                <ul className="barras">
                  {resultado.slice(0, 3).map((r) => (
                    <li key={r.id}>
                      <span>{clasePorId(r.id).nombre}</span>
                      <meter min="0" max="1" value={r.puntaje} />
                      <b>{Math.round(r.puntaje * 100)}%</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {(estado === 'listo' || estado === 'error') && !confirmada && (
        <div className="tarjeta">
          <p><strong>Tú decides:</strong> ¿qué material es?</p>
          <div className="opciones">
            {CLASES.filter((c) => c.id !== 'ninguno').map((c) => (
              <button key={c.id} type="button" aria-pressed={elegida === c.id} onClick={() => setElegida(c.id)}>
                {c.nombre}
              </button>
            ))}
          </div>
          <button type="button" className="publicar" disabled={!elegida} onClick={confirmar}>Confirmar</button>
        </div>
      )}

      {clase && (
        <div className="tarjeta">
          <h3>{clase.nombre}: cómo separarlo</h3>
          <ol>{clase.pasos.map((p) => <li key={p}>{p}</li>)}</ol>
          <button type="button" className="secundario" onClick={() => setConfirmada(null)}>Corregir material</button>
          {confirmada === 'organico' && (
            <button type="button" className="ver" onClick={() => ir('ideas')}>Ver cómo compostar</button>
          )}

          {clase.vendible && (
            <>
              <h3>Quién lo compra en Cochabamba</h3>
              {!compradores.length && <p>Todavía no hay compradores cargados.</p>}
              <ul className="compradores">
                {compradores.map((r) => (
                  <li key={r.id}>
                    <div>
                      <strong>{r.nombre}</strong>
                      <span>Bs {bs(r.precios[confirmada])} /kg · {r.etiqueta} · {r.transporte ? 'pasa a recoger' : 'tú llevas'}</span>
                    </div>
                    <button type="button" className="secundario" onClick={() => verEnMapa({ id: r.id })}>Ver en mapa</button>
                    {r.transporte && <PedirRecojo recolector={r} materialInicial={confirmada} ia={ia} onPedir={onPedir} />}
                  </li>
                ))}
              </ul>
              <p className="nota">Compradores y precios de muestra.</p>
            </>
          )}

          {sitios.length > 0 && (
            <>
              <h3>Dónde dejarlo</h3>
              <ul className="compradores">
                {sitios.map((p) => (
                  <li key={p.id}>
                    <div><strong>{p.nombre}</strong><span>{p.etiqueta}</span></div>
                    <button type="button" className="secundario" onClick={() => verEnMapa({ id: p.id, capa: 'todos', departamento: p.departamento })}>Ver en mapa</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {revisiones.length > 0 && (
        <p className="nota">
          En este dispositivo, la persona confirmó la sugerencia de la IA en {aciertos} de {revisiones.length} fotos.
        </p>
      )}

      <Evaluacion />
    </section>
  )
}
