import { useEffect, useRef, useState } from 'react'
import { detectar } from '../ai/detector.js'
import { LOTES, OBJETOS, lotePorId, objetoPorId } from '../data/detectables.js'
import { estadoDe, veredicto } from '../lib/reglasLote.js'
import { aFoto } from '../lib/captura.js'
import Recuadros from '../components/Recuadros.jsx'

const ETIQUETAS = {
  permitido: 'Permitido',
  'no-permitido': 'NO permitido',
  peligroso: 'PELIGROSO',
  dudoso: 'Revisar',
}

const VEREDICTOS = {
  peligro: 'Posible residuo peligroso. Sepáralo sin abrirlo y llévalo a un punto autorizado.',
  contaminado: 'Hay objetos que este lote no admite. Sepáralos antes de entregar.',
  revisar: 'La IA no está segura de algunos objetos. Revísalos tú.',
  'sin-alertas': 'La cámara no ve objetos prohibidos. Confirma a simple vista: puede haber objetos ocultos.',
  vacio: 'No se reconoció ningún objeto. Acerca la cámara y mejora la luz.',
}

export default function VistaCamara() {
  const [loteId, setLoteId] = useState(LOTES[0].id)
  const [flujo, setFlujo] = useState(null)
  const [continuo, setContinuo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [avance, setAvance] = useState(null)
  const [analisis, setAnalisis] = useState(null) // { url, detecciones, ms }
  const [error, setError] = useState('')
  const video = useRef(null)
  const libre = useRef(true)
  const montado = useRef(true)

  const lote = lotePorId(loteId)
  const detecciones = analisis?.detecciones ?? []
  const resumen = analisis && veredicto(detecciones, lote)

  useEffect(() => {
    montado.current = true
    return () => { montado.current = false }
  }, [])

  useEffect(() => {
    if (!flujo) return
    video.current.srcObject = flujo
    return () => flujo.getTracks().forEach((t) => t.stop())
  }, [flujo])

  useEffect(() => () => { if (analisis?.url) URL.revokeObjectURL(analisis.url) }, [analisis?.url])

  async function encender() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador solo permite la cámara en localhost o con https. Usa "Subir foto".')
      return
    }
    try {
      const nuevo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      if (!montado.current) return nuevo.getTracks().forEach((t) => t.stop())
      setFlujo(nuevo)
    } catch {
      setError('No se pudo abrir la cámara. Revisa el permiso o usa "Subir foto".')
    }
  }

  function apagar() {
    setContinuo(false)
    setFlujo(null)
  }

  async function analizar(obtenerFoto) {
    if (!libre.current) return
    libre.current = false
    setOcupado(true)
    setError('')
    try {
      const foto = await obtenerFoto()
      const salida = await detectar(foto, setAvance)
      if (montado.current) setAnalisis({ ...salida, url: URL.createObjectURL(foto) })
    } catch (fallo) {
      console.error(fallo)
      setContinuo(false)
      setError('No se pudo analizar (sin conexión para descargar el modelo la primera vez, o imagen no soportada). Revisa el lote a mano.')
    } finally {
      libre.current = true
      if (montado.current) {
        setOcupado(false)
        setAvance(null)
      }
    }
  }

  const delVideo = () => {
    const v = video.current
    if (!v?.videoWidth) throw new Error('La cámara todavía no tiene imagen.')
    return aFoto(v, v.videoWidth, v.videoHeight)
  }

  function subir(event) {
    const archivo = event.target.files?.[0]
    event.target.value = ''
    if (!archivo) return
    setContinuo(false)
    analizar(async () => {
      const imagen = await createImageBitmap(archivo)
      return aFoto(imagen, imagen.width, imagen.height)
    })
  }

  // En modo continuo, cada análisis empieza cuando termina el anterior.
  useEffect(() => {
    if (!continuo || !flujo || ocupado) return
    const espera = setTimeout(() => analizar(async () => delVideo()), 600)
    return () => clearTimeout(espera)
  }, [continuo, flujo, ocupado])

  const corregir = (indice, id) =>
    setAnalisis((a) => ({
      ...a,
      detecciones: a.detecciones.map((d, i) => (i === indice ? { ...d, id, revisada: true } : d)),
    }))

  const quitar = (indice) =>
    setAnalisis((a) => ({ ...a, detecciones: a.detecciones.filter((_, i) => i !== indice) }))

  return (
    <section className="vista vista-camara">
      <h2>Cámara de control</h2>
      <p className="lead">Elige el lote y apunta la cámara. La IA marca los objetos y las reglas del lote dicen cuáles no entran. La imagen no sale de tu dispositivo.</p>

      <p className="grupo">¿Qué lote estás armando?</p>
      <div className="capas">
        {LOTES.map((l) => (
          <button key={l.id} type="button" aria-pressed={loteId === l.id} onClick={() => setLoteId(l.id)}>{l.nombre}</button>
        ))}
      </div>

      <div className="tarjeta">
        {flujo && <video ref={video} className="visor" autoPlay playsInline muted />}
        <div className="controles">
          {flujo ? (
            <>
              <button type="button" className="publicar" disabled={ocupado} onClick={() => analizar(async () => delVideo())}>Analizar ahora</button>
              <button type="button" className="secundario" aria-pressed={continuo} onClick={() => setContinuo((c) => !c)}>
                {continuo ? 'Detener análisis continuo' : 'Análisis continuo'}
              </button>
              <button type="button" className="secundario" onClick={apagar}>Apagar cámara</button>
            </>
          ) : (
            <button type="button" className="publicar" onClick={encender}>Encender cámara</button>
          )}
          <label className="subir">
            <input type="file" accept="image/*" disabled={ocupado} onChange={subir} />
            Subir foto
          </label>
        </div>
        {ocupado && (
          <p role="status">
            {avance !== null && avance < 100 ? `Descargando el modelo (solo la primera vez): ${avance}%` : 'Analizando…'}
          </p>
        )}
        {error && <p className="alerta" role="alert">{error}</p>}
      </div>

      {analisis && (
        <div className="tarjeta">
          <p className={`veredicto veredicto-${resumen.nivel}`} role="status">{VEREDICTOS[resumen.nivel]}</p>
          <Recuadros url={analisis.url} detecciones={detecciones} lote={lote} />
          <ul className="compradores">
            {detecciones.map((d, i) => {
              const estado = estadoDe(d, lote)
              return (
                <li key={i}>
                  <div>
                    <strong>{i + 1}. <em className={`sello es-${estado}`}>{ETIQUETAS[estado]}</em></strong>
                    <span>{d.revisada ? 'Corregido por una persona' : `Puntaje del modelo: ${Math.round(d.puntaje * 100)}%`}</span>
                  </div>
                  <select aria-label={`Objeto ${i + 1}`} value={d.id} onChange={(e) => corregir(i, e.target.value)}>
                    {OBJETOS.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                  </select>
                  <button type="button" className="secundario" onClick={() => quitar(i)}>No es un objeto</button>
                </li>
              )
            })}
          </ul>
          <p className="aviso-camara">
            Tiempo de análisis: {(analisis.ms / 1000).toFixed(1)} s. Las reglas de cada lote son de ejemplo: el centro receptor confirma qué acepta.
          </p>
        </div>
      )}
    </section>
  )
}
