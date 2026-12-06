import { useEffect, useRef, useState } from 'react'
import { aFoto } from '../lib/captura.js'
import { emitirVideo } from '../lib/directo.js'

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const INTERVALO_MS = 90 // hasta unas 11 imágenes por segundo
const MAXIMO_EN_CAMINO = 3

// El celular solo captura y envía: el análisis lo hace la compu del panel.
export default function VistaCelular({ sala }) {
  const [flujo, setFlujo] = useState(null)
  const [resultado, setResultado] = useState(null)
  const [enviados, setEnviados] = useState(0)
  const [error, setError] = useState('')
  const [directo, setDirecto] = useState(false)
  const video = useRef(null)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => { montado.current = false }
  }, [])

  useEffect(() => {
    if (!flujo) return
    video.current.srcObject = flujo
    let sigue = true
    let candado
    navigator.wakeLock?.request('screen').then((c) => { candado = c }).catch(() => {})

    // Primero se intenta el video en tiempo real; mientras no conecte, se envían fotos.
    let enVivo = false
    const dejarDeEmitir = emitirVideo(sala, flujo, {
      alEstado: (ok) => {
        enVivo = ok
        setDirecto(ok)
        if (ok) setError('')
      },
      alResultado: setResultado,
    })

    // Varios envíos a la vez: así la red lenta no frena las fotos.
    let enCamino = 0
    let frenadoHasta = 0

    async function enviar(foto) {
      enCamino++
      try {
        const r = await fetch(`/api/camara/${sala}/cuadro`, {
          method: 'POST',
          headers: { 'Content-Type': 'image/jpeg', 'X-Marca': String(Date.now()) },
          body: foto,
          signal: AbortSignal.timeout(8000),
        })
        if (!r.ok) throw new Error(`envío ${r.status}`)
        const datos = await r.json()
        if (!sigue) return
        setResultado(datos.resultado)
        setEnviados((n) => n + 1)
        setError('')
      } catch {
        frenadoHasta = Date.now() + 1000
        if (sigue) setError('Sin conexión con la compu. Reintentando…')
      } finally {
        enCamino--
      }
    }

    async function capturar() {
      while (sigue) {
        const inicio = Date.now()
        const v = video.current
        if (!enVivo && v?.videoWidth && enCamino < MAXIMO_EN_CAMINO && inicio >= frenadoHasta) {
          try {
            enviar(await aFoto(v, v.videoWidth, v.videoHeight, { maximo: 480, calidad: 0.6 }))
          } catch {
            // Un cuadro que no se pudo capturar se salta.
          }
        }
        await pausa(Math.max(0, INTERVALO_MS - (Date.now() - inicio)))
      }
    }
    capturar()

    return () => {
      sigue = false
      dejarDeEmitir()
      setDirecto(false)
      candado?.release().catch(() => {})
      flujo.getTracks().forEach((t) => t.stop())
    }
  }, [flujo, sala])

  // El celular vibra cuando aparece algo que no puede pasar (no todos los equipos lo permiten).
  const alerta = flujo && ['contaminado', 'peligro'].includes(resultado?.nivel) ? resultado.nivel : null
  useEffect(() => {
    if (alerta) navigator.vibrate?.(alerta === 'peligro' ? [300, 100, 300, 100, 300] : [250, 120, 250])
  }, [alerta])

  async function encender() {
    setError('')
    try {
      const nuevo = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, frameRate: { ideal: 30 } },
        audio: false,
      })
      if (!montado.current) return nuevo.getTracks().forEach((t) => t.stop())
      setFlujo(nuevo)
    } catch {
      setError('No se pudo abrir la cámara. Usa el enlace https y acepta el permiso.')
    }
  }

  return (
    <section className="vista vista-camara">
      <img className="logo logo-grande" src="/logo.png" alt="Cachivache" />
      <h2>Celular como cámara</h2>
      <p className="lead">El video se envía a la computadora del panel y no se guarda. Evita enfocar personas.</p>
      <div className="tarjeta">
        {resultado && flujo && <p className={`veredicto aviso-lote veredicto-${resultado.nivel}`} role="alert">{resultado.texto}</p>}
        {flujo && <video ref={video} className="visor" autoPlay playsInline muted />}
        <div className="controles">
          {flujo ? (
            <button type="button" className="secundario" onClick={() => setFlujo(null)}>Detener</button>
          ) : (
            <button type="button" className="publicar" onClick={encender}>Usar este celular como cámara</button>
          )}
        </div>
        {flujo && <p role="status">{directo ? 'Video en tiempo real conectado' : `Conectando video… mientras tanto envío fotos (${enviados})`}</p>}
        {error && <p className="alerta" role="alert">{error}</p>}
      </div>
    </section>
  )
}
