import { useCallback, useEffect, useState } from 'react'
import { nuevoId } from './sincronizacion.js'

// Estado de los contenedores en vivo: se lee una vez y después llega por eventos del servidor.
export function useContenedores() {
  const [panel, setPanel] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    try {
      const r = await fetch('/api/contenedores')
      if (!r.ok) throw new Error(r.status)
      setPanel(await r.json())
      setError('')
    } catch {
      setError('No hay conexión con el servidor de CICLO.')
    }
  }, [])

  useEffect(() => {
    cargar()
    const fuente = new EventSource('/api/eventos')
    fuente.addEventListener('contenedores', (e) => setPanel((antes) => ({ ...antes, ...JSON.parse(e.data) })))
    fuente.addEventListener('open', cargar) // al reconectar, se pone al día
    fuente.addEventListener('error', () => setError('Reconectando con el servidor…'))
    return () => fuente.close()
  }, [cargar])

  const enviar = useCallback(async (ruta, cuerpo) => {
    const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'No se pudo enviar.')
    return r.json()
  }, [])

  const depositar = useCallback(
    (contenedor, { id = nuevoId('dep'), fuente = 'boton-simulado' } = {}) =>
      enviar(`/api/contenedores/${contenedor}/depositos`, { id, fuente }),
    [enviar],
  )
  const recoger = useCallback(
    (contenedor, { kg = null, revision = null } = {}) =>
      enviar(`/api/contenedores/${contenedor}/recojos`, { id: nuevoId('rec'), kg, revision }),
    [enviar],
  )
  const entregar = useCallback(
    ({ kgRecibido, kgRechazado }) => enviar('/api/entregas', { id: nuevoId('ent'), kgRecibido, kgRechazado }),
    [enviar],
  )

  const reiniciar = useCallback(() => enviar('/api/demo/reiniciar', {}), [enviar])

  return { panel, error, depositar, recoger, entregar, reiniciar }
}
