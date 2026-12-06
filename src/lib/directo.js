// Video en tiempo real del celular a la compu (WebRTC). El video viaja entre los dos
// equipos; el servidor solo les pasa los datos para encontrarse.
// El servidor STUN de Cloudflare solo ayuda a hallar la ruta: no recibe el video.
const RED = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }
const PLAZO_CONEXION_MS = 12_000
const CORTE_MS = 4_000

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))

function juntarCandidatos(pc, plazo = 2000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((listo) => {
    const reloj = setTimeout(listo, plazo)
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState !== 'complete') return
      clearTimeout(reloj)
      listo()
    })
  })
}

async function publicar(sala, tipo, id, sdp, corte) {
  const r = await fetch(`/api/camara/${sala}/senal/${tipo}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, sdp }),
    signal: corte,
  })
  if (!r.ok) throw new Error(`señal ${r.status}`)
}

async function pedir(sala, tipo, visto, corte) {
  const r = await fetch(`/api/camara/${sala}/senal/${tipo}?visto=${encodeURIComponent(visto)}`, { signal: corte })
  if (r.status === 204) return null
  if (!r.ok) throw new Error(`señal ${r.status}`)
  return r.json()
}

// Se resuelve cuando la conexión no llega a abrirse o se cae.
function hastaCaer(pc, canal, alConectar, corte) {
  return new Promise((fin) => {
    let reloj = setTimeout(terminar, PLAZO_CONEXION_MS)
    function terminar() {
      clearTimeout(reloj)
      corte.removeEventListener('abort', terminar)
      pc.onconnectionstatechange = null
      canal.onclose = null
      fin()
    }
    function revisar() {
      const estado = pc.connectionState
      if (estado === 'connected') {
        clearTimeout(reloj)
        alConectar()
      } else if (estado === 'disconnected') {
        clearTimeout(reloj)
        reloj = setTimeout(terminar, CORTE_MS)
      } else if (estado === 'failed' || estado === 'closed') {
        terminar()
      }
    }
    pc.onconnectionstatechange = revisar
    canal.onclose = terminar
    corte.addEventListener('abort', terminar)
    revisar()
  })
}

// Lado celular: ofrece su cámara y reintenta si la conexión se cae.
export function emitirVideo(sala, flujo, { alEstado, alResultado }) {
  if (!window.RTCPeerConnection) return () => {}
  const control = new AbortController()
  const corte = control.signal

  async function intentar() {
    const pc = new RTCPeerConnection(RED)
    try {
      const canal = pc.createDataChannel('resultado')
      canal.onmessage = (e) => alResultado(JSON.parse(e.data))
      flujo.getTracks().forEach((t) => pc.addTrack(t, flujo))
      await pc.setLocalDescription(await pc.createOffer())
      await juntarCandidatos(pc)
      const id = crypto.randomUUID()
      await publicar(sala, 'oferta', id, pc.localDescription.sdp, corte)
      const limite = Date.now() + PLAZO_CONEXION_MS
      let visto = ''
      let respuesta = null
      while (!respuesta && !corte.aborted && Date.now() < limite) {
        const m = await pedir(sala, 'respuesta', visto, corte)
        if (m?.id === id) respuesta = m
        else if (m) visto = m.id
      }
      if (!respuesta || corte.aborted) return
      await pc.setRemoteDescription({ type: 'answer', sdp: respuesta.sdp })
      await hastaCaer(pc, canal, () => alEstado(true), corte)
    } finally {
      pc.close()
    }
  }

  async function ciclo() {
    while (!corte.aborted) {
      try {
        await intentar()
      } catch (fallo) {
        if (corte.aborted) return
        console.error(fallo)
      }
      if (corte.aborted) return
      alEstado(false)
      await pausa(5000)
    }
  }
  ciclo()
  return () => control.abort()
}

// Lado compu: contesta cada oferta nueva y avisa cuando hay video.
export function recibirVideo(sala, { alConectar }) {
  if (!window.RTCPeerConnection) return () => {}
  const control = new AbortController()
  const corte = control.signal
  let actual = null

  function soltar() {
    if (!actual) return
    const pc = actual
    actual = null
    pc.onconnectionstatechange = null
    pc.close()
    alConectar(null)
  }

  async function contestar(oferta) {
    soltar()
    const pc = new RTCPeerConnection(RED)
    actual = pc
    let flujo = null
    let canal = null
    pc.ontrack = (e) => { flujo = e.streams[0] }
    pc.ondatachannel = (e) => { canal = e.channel }
    pc.onconnectionstatechange = () => {
      if (pc !== actual) return
      const estado = pc.connectionState
      if (estado === 'connected') {
        alConectar({
          flujo,
          enviar(resultado) {
            if (canal?.readyState !== 'open') return false
            canal.send(JSON.stringify(resultado))
            return true
          },
        })
      } else if (estado === 'disconnected' || estado === 'failed' || estado === 'closed') {
        alConectar(null)
        if (estado !== 'disconnected') soltar()
      }
    }
    await pc.setRemoteDescription({ type: 'offer', sdp: oferta.sdp })
    await pc.setLocalDescription(await pc.createAnswer())
    await juntarCandidatos(pc)
    await publicar(sala, 'respuesta', oferta.id, pc.localDescription.sdp, corte)
  }

  async function ciclo() {
    let visto = ''
    while (!corte.aborted) {
      try {
        const oferta = await pedir(sala, 'oferta', visto, corte)
        if (!oferta) continue
        visto = oferta.id
        await contestar(oferta)
      } catch (fallo) {
        if (corte.aborted) return
        console.error(fallo)
        await pausa(1500)
      }
    }
  }
  ciclo()
  return () => {
    control.abort()
    soltar()
  }
}
