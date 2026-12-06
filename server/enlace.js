// Enlace público (https) para el código QR del panel en vivo: la cámara del celular solo funciona en https.
// Sale de la variable URL_PUBLICA o del túnel rápido de cloudflared que corre en esta computadora.
import { randomUUID } from 'node:crypto'

// Identifica a este proceso: el túnel puede apuntar a otro servidor (por ejemplo, el del escáner en el 5444).
// Si el celular entrara por ese túnel, mandaría las imágenes a un servidor que este panel no lee.
const INSTANCIA = randomUUID()

async function apuntaAEsteServidor(url) {
  try {
    const r = await fetch(`${url}/api/instancia`, { signal: AbortSignal.timeout(4000) })
    return r.ok && (await r.json()).id === INSTANCIA
  } catch {
    return false
  }
}

export async function enlacePublico() {
  // En Render la dirección pública llega en RENDER_EXTERNAL_URL.
  const fija = process.env.URL_PUBLICA || process.env.RENDER_EXTERNAL_URL
  if (fija) return fija
  for (let puerto = 20241; puerto <= 20245; puerto++) {
    let hostname
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/quicktunnel`, { signal: AbortSignal.timeout(500) })
      ;({ hostname } = await r.json())
    } catch {
      continue // No hay túnel en este puerto.
    }
    if (hostname && (await apuntaAEsteServidor(`https://${hostname}`))) return `https://${hostname}`
  }
  return null
}

export const rutaEnlace = async (req, res) => res.json({ url: await enlacePublico() })
export const rutaInstancia = (req, res) => res.json({ id: INSTANCIA })
