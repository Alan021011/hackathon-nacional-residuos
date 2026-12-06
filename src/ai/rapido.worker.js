// Detector rápido para el video en vivo.
import { AutoModelForObjectDetection, AutoProcessor, RawImage } from '@huggingface/transformers'
import { DE_COCO, MINIMO_RAPIDO, SEGURO_RAPIDO } from '../data/coco.js'
import { decodificar } from '../lib/decodificar.js'
import { usarHilos } from './hilos.js'

const MODELO = 'onnx-community/dfine_n_coco-ONNX'

usarHilos()

let carga = null

function cargar(turno) {
  if (!carga) {
    const progress_callback = (p) => {
      if (p.status === 'progress' && p.file?.endsWith('.onnx')) {
        self.postMessage({ turno, avance: Math.round(p.progress) })
      }
    }
    carga = Promise.all([
      AutoModelForObjectDetection.from_pretrained(MODELO, { dtype: 'fp32', progress_callback }),
      AutoProcessor.from_pretrained(MODELO),
    ]).catch((error) => {
      carga = null
      throw error
    })
  }
  return carga
}

self.onmessage = async ({ data: { turno, foto } }) => {
  try {
    const [modelo, preparar] = await cargar(turno)
    const imagen = await RawImage.fromBlob(foto)
    const inicio = performance.now()
    const { logits, pred_boxes } = await modelo(await preparar(imagen))
    const detecciones = decodificar(logits.data, pred_boxes.data, logits.dims[2], MINIMO_RAPIDO)
      .map(({ clase, puntaje, caja }) => ({ id: DE_COCO[modelo.config.id2label[clase]], puntaje, seguro: SEGURO_RAPIDO, caja }))
      .filter((d) => d.id)
    self.postMessage({ turno, detecciones, ms: Math.round(performance.now() - inicio) })
  } catch (error) {
    self.postMessage({ turno, error: String(error?.message || error) })
  }
}
