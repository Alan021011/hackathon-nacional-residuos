// La detección corre en un hilo aparte para que la cámara no se congele.
import { RawImage, env, pipeline } from '@huggingface/transformers'
import { OBJETOS } from '../data/detectables.js'
import { MINIMO } from '../lib/reglasLote.js'
import { usarHilos } from './hilos.js'
import { corregirOwlvit } from './parcheOwlvit.js'

const MODELO = 'Xenova/owlvit-base-patch32'
const ARCHIVO = `https://huggingface.co/${MODELO}/resolve/main/onnx/model_quantized.onnx`
const PROMPTS = OBJETOS.flatMap((o) => o.prompts.map((texto) => ({ texto: `a photo of ${texto}`, id: o.id })))

usarHilos()

let carga = null

async function descargar(alAvanzar) {
  const respuesta = await fetch(ARCHIVO)
  if (!respuesta.ok) throw new Error(`No se pudo descargar el modelo (${respuesta.status}).`)
  const total = Number(respuesta.headers.get('content-length'))
  const partes = []
  let leido = 0
  for (const lector = respuesta.body.getReader(); ; ) {
    const { done, value } = await lector.read()
    if (done) break
    partes.push(value)
    leido += value.length
    if (total) alAvanzar(Math.round((leido / total) * 100))
  }
  return new Uint8Array(await new Blob(partes).arrayBuffer())
}

// Deja en la caché del navegador el modelo ya corregido; la librería lo lee de ahí.
async function preparar(alAvanzar) {
  if (!self.caches) throw new Error('El detector necesita abrirse en localhost o con https.')
  const cache = await self.caches.open(env.cacheKey)
  const guardado = await cache.match(ARCHIVO)
  const bytes = guardado ? new Uint8Array(await guardado.arrayBuffer()) : await descargar(alAvanzar)
  if (corregirOwlvit(bytes) || !guardado) {
    await cache.put(ARCHIVO, new Response(bytes, { headers: { 'content-length': String(bytes.length) } }))
  }
}

function cargar(turno) {
  if (!carga) {
    carga = preparar((avance) => self.postMessage({ turno, avance }))
      .then(() => pipeline('zero-shot-object-detection', MODELO, { dtype: 'q8' }))
      .catch((error) => {
        carga = null
        throw error
      })
  }
  return carga
}

self.onmessage = async ({ data: { turno, foto } }) => {
  try {
    const modelo = await cargar(turno)
    const imagen = await RawImage.fromBlob(foto)
    const inicio = performance.now()
    const salida = await modelo(imagen, PROMPTS.map((p) => p.texto), { threshold: MINIMO, percentage: true })
    const detecciones = salida.map(({ label, score, box }) => ({
      id: PROMPTS.find((p) => p.texto === label).id,
      puntaje: score,
      caja: box,
    }))
    self.postMessage({ turno, detecciones, ms: Math.round(performance.now() - inicio) })
  } catch (error) {
    self.postMessage({ turno, error: String(error?.message || error) })
  }
}
