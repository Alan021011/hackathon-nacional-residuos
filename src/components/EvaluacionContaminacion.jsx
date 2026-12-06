// Evalúa la revisión de contaminación con fotos etiquetadas: IA (CLIP) contra la regla sin IA, sobre las mismas fotos.
// Las fotos se procesan en este navegador y no se suben. El último resultado queda guardado en este navegador.
import { useState } from 'react'
import { UMBRAL_CONTAMINACION, revisarConIa, revisarConRegla } from '../ai/contaminacion.js'
import { aCsv, etiquetaDeArchivo, resumen } from '../lib/evaluarContaminacion.js'

const CLAVE = 'ciclo.evaluacion.contaminacion'
const leer = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE))
  } catch {
    return null
  }
}
const porc = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`)

function Matriz({ titulo, m, conDudoso }) {
  const cols = conDudoso ? ['limpio', 'contaminado', 'dudoso'] : ['limpio', 'contaminado']
  return (
    <table className="matriz">
      <caption>{titulo}</caption>
      <thead>
        <tr><th scope="col">Real ↓ / Dijo →</th>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
      </thead>
      <tbody>
        {['limpio', 'contaminado'].map((r) => (
          <tr key={r}>
            <th scope="row">{r}</th>
            {cols.map((c) => <td key={c} className={c === r ? 'acierto' : c === 'dudoso' ? '' : 'error'}>{m.matriz[r][c]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ResultadoEvaluacion({ r }) {
  const filas = [
    ['Aciertos sobre todas las fotos', porc(r.ia.exactitud), porc(r.regla.exactitud)],
    ['Aciertos cuando decide', porc(r.ia.exactitudAlDecidir), porc(r.regla.exactitudAlDecidir)],
    ['Botes contaminados que detecta', porc(r.ia.detectaContaminado), porc(r.regla.detectaContaminado)],
    ['Cuando marca "contaminado", acierta', porc(r.ia.aciertaAlMarcar), porc(r.regla.aciertaAlMarcar)],
    ['Falsas alarmas (limpio marcado contaminado)', r.ia.falsasAlarmas, r.regla.falsasAlarmas],
    ['Deja la decisión a la persona ("dudoso")', `${r.ia.dudosos} de ${r.fotos}`, '0 (siempre decide)'],
  ]
  return (
    <div className="resultado-eval">
      <p>
        <b>{r.fotos} fotos</b> ({r.limpias} limpias, {r.contaminadas} contaminadas)
        {r.fecha && <> · evaluado el {new Date(r.fecha).toLocaleDateString('es-BO')}</>}
        {r.msPromedio != null && <> · la IA tardó {r.msPromedio} ms por foto en promedio</>}
      </p>
      <table className="comparacion">
        <thead><tr><th scope="col">Métrica</th><th scope="col">Con IA</th><th scope="col">Sin IA (regla de color)</th></tr></thead>
        <tbody>{filas.map(([m, a, b]) => <tr key={m}><th scope="row">{m}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
      </table>
      <div className="matrices">
        <Matriz titulo="Con IA" m={r.ia} conDudoso />
        <Matriz titulo="Sin IA" m={r.regla} />
      </div>
      {r.fotos < 30 && <p className="aviso-pocas">Con menos de 30 fotos el resultado es orientativo: una foto cambia mucho el porcentaje.</p>}
    </div>
  )
}

export default function EvaluacionContaminacion() {
  const [filas, setFilas] = useState([])
  const [estado, setEstado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [guardado, setGuardado] = useState(leer)

  async function evaluar(event) {
    const archivos = [...(event.target.files ?? [])]
    event.target.value = ''
    const validos = archivos.filter((a) => etiquetaDeArchivo(a.name))
    const omitidos = archivos.length - validos.length
    if (!validos.length) return setEstado('Ninguna foto empieza con "limpio" o "contaminado". Renómbralas y vuelve a intentar.')
    setFilas([])
    setOcupado(true)
    const hechas = []
    let fallos = 0
    for (const [i, archivo] of validos.entries()) {
      setEstado(`Revisando ${i + 1} de ${validos.length}…`)
      const url = URL.createObjectURL(archivo)
      try {
        const antes = performance.now()
        const ia = await revisarConIa(url, (p) => setEstado(`Descargando el modelo de IA (una sola vez): ${p}%`))
        const ms = Math.round(performance.now() - antes)
        const regla = await revisarConRegla(url)
        hechas.push({ archivo: archivo.name, real: etiquetaDeArchivo(archivo.name), ia: ia.sugerida, confianza: ia.confianza, regla, ms })
        setFilas([...hechas])
      } catch (error) {
        console.error(error)
        fallos++
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    setOcupado(false)
    setEstado(`Listo: ${hechas.length} fotos revisadas.${omitidos ? ` Sin etiqueta en el nombre: ${omitidos}.` : ''}${fallos ? ` Con error: ${fallos}.` : ''}`)
    if (hechas.length) {
      // La primera foto tarda más porque carga el modelo: no entra en el promedio.
      const r = { ...resumen(hechas), msPromedio: hechas.length > 1 ? resumen(hechas.slice(1)).msPromedio : null, fecha: new Date().toISOString() }
      localStorage.setItem(CLAVE, JSON.stringify(r))
      setGuardado(r)
    }
  }

  return (
    <div className="evaluacion-contaminacion">
      <h3>Medir la revisión de contaminación</h3>
      <ol className="pasos-eval">
        <li>Junta fotos reales de botes de orgánicos, idealmente 20 limpios y 20 con plástico, bolsas o envases.</li>
        <li>Nómbralas por lo que de verdad tienen: <code>limpio_01.jpg</code>, <code>contaminado_01.jpg</code>…</li>
        <li>Súbelas aquí. Se revisan en este navegador con la IA y con la regla sin IA; no se suben a ningún lado.</li>
      </ol>
      <label className="subir-eval">
        <span>{ocupado ? 'Revisando…' : 'Elegir fotos'}</span>
        <input type="file" accept="image/*" multiple disabled={ocupado} onChange={evaluar} />
      </label>
      {estado && <p role="status" className="estado-eval">{estado}</p>}
      {filas.length > 0 && ocupado && <p className="tenue">{filas.length} listas…</p>}
      {guardado && !ocupado && (
        <>
          <ResultadoEvaluacion r={guardado} />
          <button type="button" className="boton-secundario borrar-eval" onClick={() => { localStorage.removeItem(CLAVE); setGuardado(null); setFilas([]); setEstado('') }}>
            Borrar este resultado
          </button>
        </>
      )}
      {filas.length > 0 && !ocupado && (
        <>
          <details className="detalle-fotos">
            <summary>Ver foto por foto</summary>
            <div className="tabla-scroll">
              <table className="comparacion">
                <thead><tr><th scope="col">Foto</th><th scope="col">Real</th><th scope="col">IA</th><th scope="col">Sin IA</th></tr></thead>
                <tbody>
                  {filas.map((f, i) => (
                    <tr key={i}>
                      <th scope="row">{f.archivo}</th><td>{f.real}</td>
                      <td className={f.ia === f.real ? 'acierto' : f.ia === 'dudoso' ? '' : 'error'}>{f.ia} ({Math.round(f.confianza * 100)}%)</td>
                      <td className={f.regla === f.real ? 'acierto' : 'error'}>{f.regla}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <a className="boton-secundario descargar-eval" download="evaluacion-contaminacion.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(aCsv(filas))}`}>
            Descargar CSV
          </a>
        </>
      )}
      <p className="ayuda">La IA dice "dudoso" si su confianza es menor a {Math.round(UMBRAL_CONTAMINACION * 100)}%: en ese caso decide la persona.</p>
    </div>
  )
}
