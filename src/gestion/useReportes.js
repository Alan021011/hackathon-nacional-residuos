import { useEffect, useState } from 'react'

export const TIPO_REPORTE = { 'contenedor-lleno': 'Contenedor lleno', basural: 'Basural o acumulación', 'no-paso': 'El camión no pasó' }

// Reportes de vecinos (últimos 30 días): se leen una vez y los nuevos llegan por eventos. null mientras carga.
export function useReportes() {
  const [reportes, setReportes] = useState(null)
  useEffect(() => {
    fetch('/api/reportes').then((r) => r.json()).then((j) => setReportes(j.reportes)).catch(() => setReportes([]))
    const fuente = new EventSource('/api/eventos')
    fuente.addEventListener('reporte', (e) => {
      const r = { creado: new Date().toISOString(), ...JSON.parse(e.data) }
      setReportes((antes) => (antes?.some((x) => x.id === r.id) ? antes : [r, ...(antes ?? [])]))
    })
    fuente.addEventListener('reinicio', () => setReportes([]))
    return () => fuente.close()
  }, [])
  return reportes
}
