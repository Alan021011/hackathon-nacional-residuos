import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { detectar, detectarRapido } from '../ai/detector.js'
import Recuadros from '../components/Recuadros.jsx'
import { LOTES, lotePorId, objetoPorId } from '../data/detectables.js'
import { aFoto, miniatura } from '../lib/captura.js'
import { recibirVideo } from '../lib/directo.js'
import { agregar, seguir } from '../lib/registro.js'
import { aviso, combinar, estadoDe, sostener } from '../lib/reglasLote.js'

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'
const CLAVE = 'cachivache.sala'
const SIN_SENAL_MS = 3000
const REPASO_CADA_MS = 2500 // descanso entre dos repasos detallados automáticos
const REPASO_VALE_MS = 6000 // luego sus recuadros se consideran viejos
const REPASO_TRAS_FALLO_MS = 30_000

const CLAVE_REGISTRO = 'cachivache.registro'
const ETIQUETA = { permitido: 'Puede pasar', 'no-permitido': 'No puede pasar', peligroso: 'Peligroso', dudoso: 'Revisar' }

function registroGuardado() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_REGISTRO)) ?? []
  } catch {
    return []
  }
}

const horaDe = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function salaGuardada() {
  let sala = sessionStorage.getItem(CLAVE)
  if (!sala) {
    sala = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETRAS[b % LETRAS.length]).join('')
    sessionStorage.setItem(CLAVE, sala)
  }
  return sala
}

export default function VistaPanel() {
  const [sala] = useState(salaGuardada)
  const [enlace, setEnlace] = useState('')
  const [qr, setQr] = useState('')
  const [sinEnlace, setSinEnlace] = useState(false) // no se encontró el enlace público (todavía)
  const [manual, setManual] = useState('') // enlace https pegado a mano
  const [errorEnlace, setErrorEnlace] = useState('')
  const [loteId, setLoteId] = useState(LOTES[0].id)
  const [hayImagen, setHayImagen] = useState(false)
  const [fluidez, setFluidez] = useState(0) // imágenes de video por segundo; 0 = sin señal
  const [vivo, setVivo] = useState(null) // { detecciones, ms, aviso }
  const [repasar, setRepasar] = useState(true) // repaso detallado automático
  const [falloRepaso, setFalloRepaso] = useState(false)
  const repasarActual = useRef(repasar)
  repasarActual.current = repasar
  const repasoEnCurso = useRef(null)
  const [registro, setRegistro] = useState(registroGuardado) // objetos que entraron, el más reciente primero

  // Se guarda solo en esta pestaña: si se recarga la página, el registro sigue.
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_REGISTRO, JSON.stringify(registro))
    } catch {
      // Sin espacio: el registro sigue en pantalla, pero no se conserva al recargar.
    }
  }, [registro])
  const [detalle, setDetalle] = useState(null) // { url, detecciones, ms } | 'analizando'
  const [avance, setAvance] = useState(null)
  const [error, setError] = useState('')
  const [directo, setDirecto] = useState(false) // true: video en tiempo real
  const lienzo = useRef(null)
  const video = useRef(null)
  const canal = useRef(null) // conexión directa con el celular
  const ultima = useRef(null) // { foto, n, hora }
  const lote = lotePorId(loteId)
  const loteActual = useRef(lote)
  loteActual.current = lote
  const pausado = useRef(false)
  pausado.current = detalle !== null

  async function armarQr(base) {
    const completo = `${base.replace(/\/+$/, '')}/#celular=${sala}`
    setQr(await QRCode.toDataURL(completo, { width: 440, margin: 1 }))
    setEnlace(completo)
  }

  // Busca el enlace público hasta encontrarlo: el túnel puede tardar unos segundos en estar listo.
  useEffect(() => {
    let vigente = true
    async function buscar() {
      const local = ['localhost', '127.0.0.1'].includes(location.hostname)
      while (vigente) {
        let base = local ? '' : location.origin
        try {
          const r = await fetch('/api/enlace')
          base = (await r.json()).url || base
        } catch {
          // Sin servidor del panel: se usa la dirección actual si no es local.
        }
        if (!vigente) return
        if (base) {
          setSinEnlace(false)
          return armarQr(base)
        }
        setSinEnlace(true)
        await pausa(3000)
      }
    }
    buscar()
    return () => { vigente = false }
  }, [sala])

  function usarEnlaceManual(e) {
    e.preventDefault()
    const texto = manual.trim()
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/i.test(texto)) return setErrorEnlace('Pega un enlace que empiece con https://')
    setErrorEnlace('')
    setSinEnlace(false)
    armarQr(new URL(texto).origin)
  }

  // La proporción de la imagen ajusta su tamaño sin deformar los recuadros.
  const proporcion = (ancho, alto) => lienzo.current?.closest('.tarjeta').style.setProperty('--proporcion', ancho / alto)
  const fotoDelVideo = (opciones) => aFoto(video.current, video.current.videoWidth, video.current.videoHeight, opciones)

  // El video y el análisis van por separado: el video no espera a la IA.
  useEffect(() => {
    let sigue = true
    const corte = new AbortController()
    const llegadas = []

    async function recibir() {
      let desde = 0
      while (sigue) {
        try {
          const r = await fetch(`/api/camara/${sala}/cuadro?desde=${desde}`, { signal: corte.signal })
          if (r.status === 204) continue
          if (!r.ok) throw new Error(`cuadro ${r.status}`)
          desde = Number(r.headers.get('x-cuadro'))
          const foto = await r.blob()
          const imagen = await createImageBitmap(foto)
          const c = lienzo.current
          if (!sigue || !c) return
          if (c.width !== imagen.width || c.height !== imagen.height) {
            c.width = imagen.width
            c.height = imagen.height
          }
          if (!canal.current) proporcion(imagen.width, imagen.height)
          c.getContext('2d').drawImage(imagen, 0, 0)
          imagen.close()
          const hora = performance.now()
          if (!canal.current) llegadas.push(hora)
          ultima.current = { foto, n: desde, hora }
          setHayImagen(true)
        } catch (fallo) {
          if (!sigue) return
          console.error(fallo)
          await pausa(1000)
        }
      }
    }

    const v = video.current
    let turnoVideo
    function contarCuadro() {
      if (canal.current) llegadas.push(performance.now())
      turnoVideo = v.requestVideoFrameCallback?.(contarCuadro)
    }
    contarCuadro()
    v.onresize = () => { if (canal.current && v.videoWidth) proporcion(v.videoWidth, v.videoHeight) }

    const soltarVideo = recibirVideo(sala, {
      alConectar(conexion) {
        canal.current = conexion
        llegadas.length = 0
        if (conexion) {
          v.srcObject = conexion.flujo
          v.play().catch(() => {})
          setHayImagen(true)
        } else {
          v.srcObject = null
          if (!ultima.current) setHayImagen(false)
        }
        setDirecto(!!conexion)
      },
    })

    // El modo rápido no conoce la mayoría de la comida: cada tanto se repasa con el detallado.
    let repaso = null // { detecciones, hora }
    let siguienteRepaso = 0
    function lanzarRepaso(foto) {
      if (!repasarActual.current || repasoEnCurso.current || performance.now() < siguienteRepaso) return
      repasoEnCurso.current = detectar(foto, setAvance)
        .then(({ detecciones }) => {
          // Cada recuadro recuerda la imagen que lo vio: la miniatura se recorta de esa, no de la actual.
          repaso = { detecciones: detecciones.map((d) => ({ ...d, origen: foto })), hora: performance.now() }
          siguienteRepaso = performance.now() + REPASO_CADA_MS
          setFalloRepaso(false)
        })
        .catch((fallo) => {
          console.error(fallo)
          siguienteRepaso = performance.now() + REPASO_TRAS_FALLO_MS
          setFalloRepaso(true)
        })
        .finally(() => { repasoEnCurso.current = null })
    }

    // Registro de lo que entra: una captura recortada y sus datos, una vez por objeto.
    let activos = []
    async function registrar(detecciones, foto, lote, ahora) {
      // En el lote orgánico la comida es lo esperado: no se captura. Solo queda lo que no debería estar.
      const relevantes = lote.id === 'organico' ? detecciones.filter((d) => d.id !== 'organico') : detecciones
      const { activos: siguientes, nuevos, cambiados } = seguir(activos, relevantes, ahora)
      activos = siguientes
      if (cambiados.length) {
        setRegistro((r) => r.map((e) => {
          const c = cambiados.find((x) => x.clave === e.clave)
          return c ? { ...e, objeto: c.id, estado: estadoDe(c, lotePorId(e.lote)) } : e
        }))
      }
      if (!nuevos.length) return
      const entradas = []
      for (const d of nuevos) {
        try {
          entradas.push({
            clave: d.clave,
            foto: await miniatura(d.origen ?? foto, d.caja),
            objeto: d.id,
            estado: estadoDe(d, lote),
            puntaje: d.puntaje,
            lote: lote.id,
            cuando: Date.now(),
          })
        } catch (fallo) {
          console.error(fallo)
        }
      }
      if (sigue && entradas.length) setRegistro((r) => agregar(r, entradas))
    }

    let sostenido = null
    async function analizar() {
      let hecho = null
      while (sigue) {
        const enVivo = canal.current
        const actual = ultima.current
        const hayFoto = actual && actual !== hecho && performance.now() - actual.hora <= SIN_SENAL_MS
        if (pausado.current || (enVivo ? !v.videoWidth : !hayFoto)) {
          await pausa(40)
          continue
        }
        hecho = actual
        try {
          const foto = enVivo ? await fotoDelVideo({ maximo: 640, calidad: 0.8 }) : actual.foto
          const salida = await detectarRapido(foto, setAvance)
          if (!sigue) return
          lanzarRepaso(foto)
          const ahora = performance.now()
          const vigente = repasarActual.current && repaso && ahora - repaso.hora < REPASO_VALE_MS
          const detecciones = combinar(salida.detecciones, vigente ? repaso.detecciones : [])
          const lote = loteActual.current
          if (sostenido?.lote !== lote.id) sostenido = null
          sostenido = { ...sostener(sostenido, aviso(detecciones, lote), ahora), lote: lote.id }
          registrar(detecciones, foto, lote, ahora).catch(console.error)
          setVivo({ detecciones, ms: salida.ms, aviso: sostenido })
          setAvance(null)
          setError('')
          const mensaje = { nivel: sostenido.nivel, texto: `${sostenido.titulo}. ${sostenido.detalle}` }
          if (!canal.current?.enviar(mensaje)) {
            fetch(`/api/camara/${sala}/resultado`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(mensaje),
            }).catch(() => {})
          }
        } catch (fallo) {
          if (!sigue) return
          console.error(fallo)
          setError('No se pudo analizar la imagen. Reintentando…')
          await pausa(1500)
        }
      }
    }

    const contador = setInterval(() => {
      const ahora = performance.now()
      while (llegadas.length && ahora - llegadas[0] > SIN_SENAL_MS) llegadas.shift()
      setFluidez(llegadas.length / (SIN_SENAL_MS / 1000))
    }, 1000)

    recibir()
    analizar()
    return () => {
      sigue = false
      clearInterval(contador)
      corte.abort()
      soltarVideo()
      v.cancelVideoFrameCallback?.(turnoVideo)
    }
  }, [sala])

  useEffect(() => () => { if (detalle?.url) URL.revokeObjectURL(detalle.url) }, [detalle?.url])

  async function detallar() {
    setDetalle('analizando')
    try {
      const foto = canal.current ? await fotoDelVideo({ maximo: 960, calidad: 0.9 }) : ultima.current.foto
      await repasoEnCurso.current // el modelo detallado atiende un pedido a la vez
      const salida = await detectar(foto, setAvance)
      setDetalle({ ...salida, url: URL.createObjectURL(foto) })
    } catch (fallo) {
      console.error(fallo)
      setDetalle(null)
      setError('El análisis detallado falló. Revisa el lote a mano.')
    } finally {
      setAvance(null)
    }
  }

  const fijo = detalle?.url ? detalle : null
  const mensaje = fijo ? aviso(fijo.detecciones, lote) : vivo?.aviso

  return (
    <section className="vista vista-panel">
      <div className="panel-cabecera">
        <h2>Panel en vivo</h2>
        <div className="capas">
          {LOTES.map((l) => (
            <button key={l.id} type="button" aria-pressed={loteId === l.id} onClick={() => setLoteId(l.id)}>{l.nombre}</button>
          ))}
        </div>
      </div>

      <div className="panel-rejilla">
        <div className="tarjeta enlace-celular">
          <h3>Conecta el celular</h3>
          {qr ? <img className="qr" src={qr} alt="Código QR para abrir la cámara en el celular" /> : <p>Buscando el enlace…</p>}
          {sinEnlace && !qr && (
            <form className="enlace-manual" onSubmit={usarEnlaceManual}>
              <p>
                Aún no hay enlace público. Enciende el túnel con <code>npm run escaner</code> (sigo buscando solo).
                Si ya tienes un enlace https, pégalo aquí:
              </p>
              <input type="url" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="https://…trycloudflare.com" aria-label="Enlace público https" />
              <button type="submit" className="secundario">Crear QR</button>
              {errorEnlace && <p className="alerta" role="alert">{errorEnlace}</p>}
            </form>
          )}
          {enlace && (
            <button type="button" className="secundario" title={enlace} onClick={() => navigator.clipboard?.writeText(enlace)}>Copiar enlace</button>
          )}
        </div>

        <div className="tarjeta">
          <div className="panel-estado">
            <p className="estado-vivo" role="status">
              {detalle === 'analizando'
                ? 'Análisis detallado en curso…'
                : fijo
                  ? `Análisis detallado: ${(fijo.ms / 1000).toFixed(1)} s`
                  : fluidez
                    ? `${directo ? 'Video en tiempo real' : 'Respaldo por fotos'} · ${fluidez.toFixed(0)} imágenes/s${vivo ? ` · IA ${vivo.ms} ms` : ''}`
                    : directo ? 'Video en tiempo real' : hayImagen ? 'Sin señal del celular' : 'Esperando al celular…'}
              {avance !== null && avance < 100 && ` Descargando modelo: ${avance}%`}
            </p>
            {fijo ? (
              <button type="button" className="publicar" onClick={() => setDetalle(null)}>Volver al vivo</button>
            ) : (
              <button type="button" className="publicar" disabled={!hayImagen || detalle !== null} onClick={detallar}>Análisis detallado</button>
            )}
          </div>
          {error && <p className="alerta" role="alert">{error}</p>}
          {mensaje && (
            <p className={`veredicto aviso-lote veredicto-${mensaje.nivel}`} role="alert">
              <strong>{mensaje.titulo}</strong>
              {mensaje.detalle}
            </p>
          )}
          <div className="video-registro">
            <div className="video-zona">
              <div hidden={!!fijo || !hayImagen}>
                <Recuadros detecciones={vivo?.detecciones ?? []} lote={lote}>
                  <>
                    <video ref={video} hidden={!directo} autoPlay playsInline muted aria-label="Video del celular" />
                    <canvas ref={lienzo} hidden={directo} aria-label="Fotos del celular" />
                  </>
                </Recuadros>
              </div>
              {fijo && <Recuadros url={fijo.url} detecciones={fijo.detecciones} lote={lote} />}
            </div>
            <aside className="registro" aria-label="Registro de objetos que entraron">
              <div className="registro-cabecera">
                <h3>Registro ({registro.length})</h3>
                {registro.length > 0 && <button type="button" className="secundario" onClick={() => setRegistro([])}>Borrar</button>}
              </div>
              {registro.length === 0 ? (
                <p className="registro-vacio">Aquí queda una captura de cada objeto que no debería estar en el lote, con su hora.</p>
              ) : (
                <ul>
                  {registro.map((e) => (
                    <li key={e.clave} className={`es-${e.estado}`}>
                      <img src={e.foto} alt={objetoPorId(e.objeto).nombre} />
                      <div>
                        <strong>{objetoPorId(e.objeto).nombre}</strong>
                        <span className="sello-registro">{ETIQUETA[e.estado]}</span>
                        <small>{horaDe(e.cuando)} · {Math.round(e.puntaje * 100)}%</small>
                        <small>{lotePorId(e.lote)?.nombre}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
          <label className="aviso-camara">
            <input type="checkbox" checked={repasar} onChange={(e) => setRepasar(e.target.checked)} />{' '}
            Buscar comida, latas, cartón y bolsas automáticamente (tarda unos segundos más). La IA puede equivocarse: confirma a simple vista.
            {falloRepaso && ' La búsqueda automática falló; reintentará.'}
          </label>
        </div>
      </div>
    </section>
  )
}
