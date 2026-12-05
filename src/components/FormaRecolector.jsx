import { useState } from 'react'
import { MATERIALES } from '../data/recolectores.js'

export default function FormaRecolector({ deptos, onPublicar }) {
  const nombres = deptos?.features.map((f) => f.properties.nombre_dep) ?? ['Cochabamba']
  const [nombre, setNombre] = useState('')
  const [departamento, setDepartamento] = useState('Cochabamba')
  const [transporte, setTransporte] = useState(true)
  const [precios, setPrecios] = useState({ pet: '2.00', carton: '0.70', vidrio: '0.40', papel: '', metal: '' })
  const [aviso, setAviso] = useState('')

  function enviar(event) {
    event.preventDefault()
    const limpios = {}
    for (const [id, valor] of Object.entries(precios)) {
      const n = Number(String(valor).replace(',', '.'))
      if (valor !== '' && Number.isFinite(n) && n > 0) limpios[id] = n
    }
    if (!nombre.trim() || !Object.keys(limpios).length) {
      setAviso('Escribe la tienda y al menos un precio.')
      return
    }
    onPublicar({ nombre: nombre.trim(), departamento, transporte, precios: limpios })
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      <label>
        Nombre de la tienda
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Acopio del valle" />
      </label>
      <label>
        Departamento
        <select value={departamento} onChange={(e) => setDepartamento(e.target.value)}>
          {nombres.map((n) => <option key={n}>{n}</option>)}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={transporte} onChange={(e) => setTransporte(e.target.checked)} />
        Tengo transporte y paso a recoger
      </label>
      <div className="precios-form">
        {MATERIALES.map((m) => (
          <label key={m.id}>
            {m.nombre}
            <input
              inputMode="decimal"
              value={precios[m.id]}
              placeholder="Bs/kg"
              onChange={(e) => setPrecios((actual) => ({ ...actual, [m.id]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      <button className="publicar" type="submit">Publicar punto</button>
      {aviso && <p className="alerta" role="alert">{aviso}</p>}
    </form>
  )
}
