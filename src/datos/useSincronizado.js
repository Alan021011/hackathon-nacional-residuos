import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGuardado } from '../hooks/useGuardado.js'
import { VACIO, conCola, nuevoId, peticion, resolver } from './sincronizacion.js'

// Estado compartido entre celulares con respaldo sin conexión:
// 1. Cada cambio se guarda primero en este dispositivo (cola) y se ve al instante.
// 2. Cuando hay señal, la cola se envía al servidor en orden.
// 3. El servidor avisa por eventos y todos los celulares se actualizan.
// Si no hay servidor (por ejemplo, la web publicada sola), la app sigue funcionando en este dispositivo.
export function useSincronizado() {
  const [cache, setCache] = useGuardado('cachivache.v2.cache', VACIO)
  const [cola, setCola] = useGuardado('cachivache.v2.cola', [])
  const [conexion, setConexion] = useState('conectando') // conectando | en-linea | sin-conexion | solo-local
  const [aviso, setAviso] = useState('')
  const colaRef = useRef(cola)
  const hayServidor = useRef(false) // true solo después de que /api/salud respondió
  const enviando = useRef(false)
  colaRef.current = cola

  const traerEstado = useCallback(async () => {
    const r = await fetch('/api/estado')
    if (!r.ok) throw new Error(`estado ${r.status}`)
    setCache(await r.json())
  }, [setCache])

  const enviarCola = useCallback(async () => {
    // Solo se envía con el servidor confirmado: sin él, los cambios quedan guardados en la cola.
    if (enviando.current || !hayServidor.current) return
    enviando.current = true
    try {
      while (colaRef.current.length) {
        const op = colaRef.current[0]
        const [method, url, cuerpo] = peticion(op)
        let r
        try {
          r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
        } catch {
          setConexion('sin-conexion')
          return
        }
        const { quitar, aviso: texto } = resolver(r.status, await r.json().catch(() => null))
        if (!quitar) return
        if (texto) setAviso(texto)
        colaRef.current = colaRef.current.slice(1)
        setCola(colaRef.current)
      }
      await traerEstado()
    } catch {
      setConexion('sin-conexion')
    } finally {
      enviando.current = false
    }
  }, [setCola, traerEstado])

  useEffect(() => {
    let fuente
    let reintento
    let vivo = true
    function abrirEventos() {
      fuente = new EventSource('/api/eventos')
      fuente.onopen = () => {
        setConexion('en-linea')
        enviarCola().then(traerEstado).catch(() => {})
      }
      fuente.onerror = () => setConexion('sin-conexion') // EventSource reintenta solo
      const alCambiar = () => traerEstado().catch(() => {})
      for (const tipo of ['solicitud', 'punto', 'revision']) fuente.addEventListener(tipo, alCambiar)
    }
    function conectar() {
      fetch('/api/salud')
        .then(async (r) => {
          if (!vivo) return
          const ok = r.ok && (await r.json().catch(() => null))?.ok
          // Hay respuesta pero no es nuestra API: web publicada sin servidor.
          if (!ok) return setConexion('solo-local')
          hayServidor.current = true
          abrirEventos()
        })
        .catch(() => {
          // Sin red al abrir: se sigue trabajando y se reintenta.
          if (!vivo) return
          setConexion('sin-conexion')
          reintento = setTimeout(conectar, 5000)
        })
    }
    conectar()
    const alVolver = () => enviarCola()
    window.addEventListener('online', alVolver)
    return () => {
      vivo = false
      clearTimeout(reintento)
      fuente?.close()
      window.removeEventListener('online', alVolver)
    }
  }, [enviarCola, traerEstado])

  const agregar = useCallback(
    (tipo, datos) => {
      colaRef.current = [...colaRef.current, { tipo, datos }]
      setCola(colaRef.current)
      enviarCola()
    },
    [setCola, enviarCola],
  )

  const estado = useMemo(() => conCola(cache, cola), [cache, cola])

  return {
    ...estado,
    conexion,
    pendientesDeEnvio: conexion === 'solo-local' ? 0 : cola.length,
    aviso,
    cerrarAviso: () => setAviso(''),
    pedir: (datos) => agregar('solicitud', { ...datos, id: nuevoId('s'), creada: new Date().toISOString() }),
    responder: (id, estado) => agregar('responder', { id, estado }),
    publicar: (punto) => agregar('punto', punto),
    revisar: (revision) => agregar('revision', { ...revision, id: nuevoId('v') }),
  }
}
