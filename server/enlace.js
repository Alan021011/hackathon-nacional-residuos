// Enlace público (https) para el código QR del panel en vivo: la cámara del celular solo funciona en https.
// Sale de la variable URL_PUBLICA o del túnel rápido de cloudflared que corre en esta computadora.
export async function enlacePublico() {
  if (process.env.URL_PUBLICA) return process.env.URL_PUBLICA
  for (let puerto = 20241; puerto <= 20245; puerto++) {
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/quicktunnel`, { signal: AbortSignal.timeout(500) })
      const { hostname } = await r.json()
      if (hostname) return `https://${hostname}`
    } catch {
      // No hay túnel en este puerto.
    }
  }
  return null
}

export const rutaEnlace = async (req, res) => res.json({ url: await enlacePublico() })
