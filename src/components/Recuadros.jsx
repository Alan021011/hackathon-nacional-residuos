import { objetoPorId } from '../data/detectables.js'
import { estadoDe } from '../lib/reglasLote.js'

// La imagen analizada con un recuadro por objeto, coloreado según las reglas del lote.
export default function Recuadros({ url, detecciones, lote, children }) {
  return (
    <div className="lienzo">
      {children ?? <img src={url} alt="Último análisis" />}
      {detecciones.map((d, i) => (
        <div
          key={i}
          className={`recuadro es-${estadoDe(d, lote)}`}
          style={{
            left: `${d.caja.xmin * 100}%`,
            top: `${d.caja.ymin * 100}%`,
            width: `${(d.caja.xmax - d.caja.xmin) * 100}%`,
            height: `${(d.caja.ymax - d.caja.ymin) * 100}%`,
          }}
        >
          <span>{i + 1}. {objetoPorId(d.id).nombre}</span>
        </div>
      ))}
    </div>
  )
}
