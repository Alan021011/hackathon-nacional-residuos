export const SERIE = { completadas: '#1f9d55', programadas: '#1a73e8' }

// Porcentaje de kilómetros ahorrados en las rutas de cada día de la semana.
export function Tendencia({ datos, elegido }) {
  const x = (i) => 30 + (i * 160) / (datos.length - 1)
  const y = (v) => 74 - (v / 100) * 66
  const linea = datos.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.valor)}`).join(' ')
  return (
    <svg className="g-svg" viewBox="0 0 200 88" role="img" aria-label={datos.map((d) => `${d.dia}: ${Math.round(d.valor)}%`).join(', ')}>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1="26" x2="194" y1={y(v)} y2={y(v)} className="g-rejilla" />
          <text x="22" y={y(v) + 2.2} textAnchor="end">{v}%</text>
        </g>
      ))}
      <path d={`${linea} L${x(datos.length - 1)} 74 L30 74 Z`} fill="#1f9d55" opacity="0.1" />
      <path d={linea} fill="none" stroke="#1f9d55" strokeWidth="1.8" strokeLinejoin="round" />
      {datos.map((d, i) => (
        <g key={d.dia}>
          <circle cx={x(i)} cy={y(d.valor)} r={d.n === elegido ? 3.6 : 2.4} fill="#1f9d55" stroke="#fff" strokeWidth="1.2" />
          <circle cx={x(i)} cy={y(d.valor)} r="9" fill="transparent"><title>{d.dia}: {Math.round(d.valor)}% menos kilómetros</title></circle>
          <text x={x(i)} y="85" textAnchor="middle" className={d.n === elegido ? 'g-hoy' : ''}>{d.dia}</text>
        </g>
      ))}
    </svg>
  )
}

export function Recolecciones({ datos, elegido }) {
  const tope = Math.ceil(Math.max(...datos.map((d) => d.programadas), 8) / 8) * 8
  const y = (v) => 74 - (v / tope) * 66
  const barra = (x, v, color, rotulo) =>
    v > 0 && (
      <path d={`M${x} 74 V${y(v) + 2} q0-2 2-2 h3 q2 0 2 2 V74 Z`} fill={color}>
        <title>{rotulo}: {v} paradas</title>
      </path>
    )
  return (
    <svg className="g-svg" viewBox="0 0 200 88" role="img" aria-label={datos.map((d) => `${d.dia}: ${d.completadas} de ${d.programadas}`).join(', ')}>
      {[0, tope / 2, tope].map((v) => (
        <g key={v}>
          <line x1="22" x2="196" y1={y(v)} y2={y(v)} className="g-rejilla" />
          <text x="18" y={y(v) + 2.2} textAnchor="end">{v}</text>
        </g>
      ))}
      {datos.map((d, i) => {
        const x = 30 + i * 28
        return (
          <g key={d.dia}>
            {barra(x, d.completadas, SERIE.completadas, `${d.dia} completadas`)}
            {barra(x + 9, d.programadas, SERIE.programadas, `${d.dia} programadas`)}
            <text x={x + 8} y="85" textAnchor="middle" className={d.n === elegido ? 'g-hoy' : ''}>{d.dia}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function Dona({ partes, centro, rotulo }) {
  const total = partes.reduce((s, p) => s + p.valor, 0) || 1
  let desde = 0
  return (
    <div className="dona">
      <svg viewBox="0 0 42 42" role="img" aria-label={partes.map((p) => `${p.nombre}: ${p.valor}`).join(', ')}>
        <circle cx="21" cy="21" r="15.9" fill="none" stroke="#e8eef0" strokeWidth="7" />
        {partes.filter((p) => p.valor > 0).map((p) => {
          const largo = (p.valor / total) * 100
          const visible = Math.max(largo - 0.8, 0)
          const arco = (
            <circle key={p.nombre} cx="21" cy="21" r="15.9" fill="none" stroke={p.color} strokeWidth="7" pathLength="100"
              strokeDasharray={`${visible} ${100 - visible}`} strokeDashoffset={25 - desde}>
              <title>{p.nombre}: {p.valor}</title>
            </circle>
          )
          desde += largo
          return arco
        })}
        <text x="21" y="21.5" textAnchor="middle" className="dona-n">{centro}</text>
        <text x="21" y="26.5" textAnchor="middle" className="dona-t">{rotulo}</text>
      </svg>
      <ul>
        {partes.map((p) => (
          <li key={p.nombre}>
            <i style={{ background: p.color }} />
            <span>{p.nombre}<b>{p.valor} ({Math.round((p.valor / total) * 100)}%)</b></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Mejores({ rutas, onElegir }) {
  const filas = rutas.map((r) => ({ ...r, pct: (1 - r.km / r.kmLista) * 100 })).sort((a, b) => b.pct - a.pct)
  return (
    <ol className="mejores">
      {filas.map((r, i) => (
        <li key={r.id}>
          <button type="button" onClick={() => onElegir(r.zona)} title={`${r.nombre}: ${r.km} km en vez de ${r.kmLista} km`}>
            <b>{i + 1}</b>
            <span>{r.nombre}<i><u style={{ width: `${r.pct}%` }} /></i></span>
            <em>{Math.round(r.pct)}%</em>
          </button>
        </li>
      ))}
    </ol>
  )
}
