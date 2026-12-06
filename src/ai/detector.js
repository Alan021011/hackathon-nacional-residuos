// La foto se procesa en el navegador de este equipo, con un hilo aparte por modelo.
import { sinRepetidos } from '../lib/reglasLote.js'

function crearDetector(nuevoHilo) {
  let hilo = null
  let siguiente = 0
  const pendientes = new Map()

  function reiniciar(mensaje) {
    hilo?.terminate()
    hilo = null
    for (const p of pendientes.values()) p.reject(new Error(mensaje))
    pendientes.clear()
  }

  function crear() {
    const nuevo = nuevoHilo()
    nuevo.onmessage = ({ data }) => {
      const p = pendientes.get(data.turno)
      if (!p) return
      if (data.avance !== undefined) return p.alAvanzar?.(data.avance)
      pendientes.delete(data.turno)
      if (data.error) p.reject(new Error(data.error))
      else p.resolve({ detecciones: sinRepetidos(data.detecciones), ms: data.ms })
    }
    nuevo.onerror = () => reiniciar('El detector se detuvo.')
    return nuevo
  }

  return function (foto, alAvanzar) {
    hilo ??= crear()
    const turno = ++siguiente
    return new Promise((resolve, reject) => {
      pendientes.set(turno, { resolve, reject, alAvanzar })
      hilo.postMessage({ turno, foto })
    })
  }
}

// Detallado: busca muchos objetos descritos con texto, pero tarda segundos.
export const detectar = crearDetector(() => new Worker(new URL('./detector.worker.js', import.meta.url), { type: 'module' }))

// Rápido: pocas clases, pensado para video en vivo.
export const detectarRapido = crearDetector(() => new Worker(new URL('./rapido.worker.js', import.meta.url), { type: 'module' }))
