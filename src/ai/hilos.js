import { env } from '@huggingface/transformers'

// Varios hilos solo funcionan si la página está aislada (ver server/panel.js).
export function usarHilos() {
  if (!self.crossOriginIsolated) return 1
  const hilos = Math.min(4, Math.max(1, Math.floor(navigator.hardwareConcurrency / 2)))
  env.backends.onnx.wasm.numThreads = hilos
  return hilos
}
