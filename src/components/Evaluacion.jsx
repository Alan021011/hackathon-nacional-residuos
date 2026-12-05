import { useState } from 'react'
import { MODELO, clasificar } from '../ai/clasificador.js'
import { clasificarPorColor } from '../ai/lineaBase.js'
import { aCsv, etiquetaDeArchivo, resumir } from '../ai/evaluacion.js'
import { CLASES } from '../data/clases.js'

// Compara IA contra la alternativa sin IA sobre las mismas fotos.
export default function Evaluacion() {
  const [filas, setFilas] = useState([])
  const [estado, setEstado] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function evaluar(event) {
    const archivos = [...(event.target.files ?? [])]
    event.target.value = ''
    const validos = archivos.filter((a) => etiquetaDeArchivo(a.name))
    const omitidos = archivos.length - validos.length
    setFilas([])
    setOcupado(true)
    const hechas = []
    let fallos = 0
    for (const [i, archivo] of validos.entries()) {
      setEstado(`Evaluando ${i + 1} de ${validos.length}…`)
      const url = URL.createObjectURL(archivo)
      try {
        const antes = performance.now()
        const [mejor] = await clasificar(url)
        const ms = Math.round(performance.now() - antes)
        const color = await clasificarPorColor(url)
        hechas.push({ archivo: archivo.name.replaceAll(',', ' '), real: etiquetaDeArchivo(archivo.name), ia: mejor.id, confianza: mejor.puntaje, color, ms })
        setFilas([...hechas])
      } catch (error) {
        console.error(error)
        fallos++
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    setOcupado(false)
    setEstado(`Listo. Omitidas por nombre: ${omitidos}. Con error: ${fallos}.`)
  }

  const r = resumir(filas)
  const pct = (n) => `${n} de ${r.total} (${Math.round((n / r.total) * 100)}%)`

  return (
    <details className="tarjeta evaluacion">
      <summary>Evaluar el detector con fotos de prueba</summary>
      <p>
        Nombra cada foto con su material al inicio ({CLASES.map((c) => c.id).join(', ')}), por ejemplo <code>pet_01.jpg</code>.
        Modelo: <code>{MODELO}</code>.
      </p>
      <input type="file" accept="image/*" multiple disabled={ocupado} onChange={evaluar} />
      {estado && <p role="status">{estado}</p>}
      {r.total > 0 && (
        <>
          <p><strong>Con IA:</strong> {pct(r.ia)}</p>
          <p><strong>Sin IA (color promedio):</strong> {pct(r.color)}</p>
          <div className="tabla">
            <table>
              <thead><tr><th>Foto</th><th>Real</th><th>IA</th><th>Sin IA</th></tr></thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={i}><td>{f.archivo}</td><td>{f.real}</td><td>{f.ia} ({Math.round(f.confianza * 100)}%)</td><td>{f.color}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <a className="ruta" download="evaluacion.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(aCsv(filas))}`}>
            Descargar CSV
          </a>
        </>
      )}
    </details>
  )
}
