import { CLASES } from '../data/clases.js'

export const MODELO = 'Xenova/clip-vit-base-patch32'
export const UMBRAL = 0.6

const PROMPTS = CLASES.flatMap((c) => c.prompts.map((texto) => ({ texto, clase: c.id })))

let carga = null

// El modelo se descarga una sola vez y queda en la caché del navegador.
export function cargarModelo(alAvanzar) {
  if (!carga) {
    carga = import('@huggingface/transformers')
      .then(({ pipeline }) =>
        pipeline('zero-shot-image-classification', MODELO, {
          dtype: 'q8',
          progress_callback: (p) => {
            if (p.status === 'progress' && p.file?.endsWith('.onnx')) alAvanzar?.(Math.round(p.progress))
          },
        }),
      )
      .catch((error) => {
        carga = null
        throw error
      })
  }
  return carga
}

// La foto se procesa en el dispositivo: no se envía a ningún servidor.
export async function clasificar(url, alAvanzar) {
  const modelo = await cargarModelo(alAvanzar)
  const salida = await modelo(
    url,
    PROMPTS.map((p) => p.texto),
    { hypothesis_template: '{}' },
  )
  const suma = {}
  for (const { label, score } of salida) {
    const { clase } = PROMPTS.find((p) => p.texto === label)
    suma[clase] = (suma[clase] || 0) + score
  }
  return Object.entries(suma)
    .map(([id, puntaje]) => ({ id, puntaje }))
    .sort((a, b) => b.puntaje - a.puntaje)
}
