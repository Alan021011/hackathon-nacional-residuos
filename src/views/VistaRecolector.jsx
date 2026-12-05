import FormaRecolector from '../components/FormaRecolector.jsx'
import { clasePorId } from '../data/clases.js'
import { nombreMaterial } from '../data/recolectores.js'

const ETIQUETA_ESTADO = { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada' }

export default function VistaRecolector({ deptos, solicitudes, onResponder, onPublicar }) {
  return (
    <section className="vista">
      <h2>Solicitudes de recojo</h2>
      <p className="lead">Aquí llegan en vivo los pedidos hechos desde el mapa o el detector, desde cualquier celular. El primero que responde se queda con el pedido.</p>
      {!solicitudes.length && <p className="tarjeta">Todavía no hay solicitudes.</p>}
      <ul className="compradores">
        {solicitudes.map((s) => (
          <li key={s.id} className="tarjeta">
            <div>
              <strong>{nombreMaterial(s.material)} · {s.kg} kg · {s.zona}</strong>
              <span>Para {s.recolector} · {ETIQUETA_ESTADO[s.estado]}</span>
              {s.ia && (
                <span>La IA sugirió {clasePorId(s.ia.sugerida)?.nombre} ({Math.round(s.ia.confianza * 100)}%). Revisa el material al recoger.</span>
              )}
            </div>
            {s.estado === 'pendiente' && (
              <>
                <button type="button" className="publicar" onClick={() => onResponder(s.id, 'aceptada')}>✓ Aceptar</button>
                <button type="button" className="secundario" onClick={() => onResponder(s.id, 'rechazada')}>Rechazar</button>
              </>
            )}
          </li>
        ))}
      </ul>

      <h2>Publica tu punto</h2>
      <FormaRecolector deptos={deptos} onPublicar={onPublicar} />
    </section>
  )
}
