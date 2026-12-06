// Enlace público del túnel, para el código QR del panel. Lo usan los dos servidores (panel.js y app.js).
// Se busca en este orden: variable URL_PUBLICA, archivo .enlace-publico (lo escribe `npm run escaner`)
// y el que informa cloudflared en su puerto local de métricas.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const ARCHIVO = fileURLToPath(new URL('../.enlace-publico', import.meta.url))
const LIMPIO = /^https:\/\/[a-z0-9.-]+$/i

export async function enlacePublico() {
  const manual = process.env.URL_PUBLICA?.trim().replace(/\/+$/, '')
  if (manual && LIMPIO.test(manual)) return manual

  try {
    const texto = (await readFile(ARCHIVO, 'utf8')).trim().replace(/\/+$/, '')
    if (LIMPIO.test(texto)) return texto
  } catch {
    // Sin archivo: se prueba con cloudflared.
  }

  for (let puerto = 20241; puerto <= 20250; puerto++) {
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

export function rutaEnlace() {
  return async (req, res) => res.json({ url: await enlacePublico() })
}
