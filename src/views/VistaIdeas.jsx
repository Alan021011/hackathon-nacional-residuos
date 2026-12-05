import { IDEAS } from '../data/ideas.js'

const GRUPOS = [...new Set(IDEAS.map((i) => i.grupo))]

export default function VistaIdeas() {
  return (
    <section className="vista">
      <h2>Ideas antes de botar</h2>
      <p className="lead">Técnicas caseras para aprovechar lo orgánico y reutilizar lo seco.</p>
      {GRUPOS.map((grupo) => (
        <div key={grupo}>
          <h3 className="grupo">{grupo}</h3>
          <div className="rejilla">
            {IDEAS.filter((i) => i.grupo === grupo).map((idea) => (
              <details key={idea.id} className="tarjeta">
                <summary>{idea.titulo}</summary>
                <p><strong>Necesitas:</strong> {idea.materiales}.</p>
                <ol>{idea.pasos.map((p) => <li key={p}>{p}</li>)}</ol>
              </details>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
