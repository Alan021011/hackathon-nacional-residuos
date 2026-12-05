import { useState } from 'react'
import { nombreMaterial } from '../data/recolectores.js'

const ZONAS = ['Cochabamba', 'Quillacollo', 'Sacaba', 'Colcapirhua', 'Tiquipaya', 'Vinto']

// Solo pide zona, material y peso: ningún dato personal.
export default function PedirRecojo({ recolector, materialInicial, ia, onPedir }) {
  const materiales = Object.keys(recolector.precios)
  const [abierto, setAbierto] = useState(false)
  const [material, setMaterial] = useState(materialInicial ?? materiales[0])
  const [kg, setKg] = useState('5')
  const [zona, setZona] = useState(ZONAS[0])
  const [aviso, setAviso] = useState('')
  const elegido = materiales.includes(material) ? material : materiales[0]

  function enviar(event) {
    event.preventDefault()
    const peso = Number(kg.replace(',', '.'))
    if (!Number.isFinite(peso) || peso <= 0) {
      setAviso('Escribe un peso aproximado mayor a cero.')
      return
    }
    onPedir({ recolectorId: recolector.id, recolector: recolector.nombre, material: elegido, kg: peso, zona, ia })
    setAbierto(false)
    setAviso('Solicitud enviada. El recolector la verá en su bandeja.')
  }

  return (
    <div className="pedir">
      {!abierto && (
        <button type="button" className="ver" onClick={() => { setAbierto(true); setAviso('') }}>
          Pedir recojo
        </button>
      )}
      {abierto && (
        <form onSubmit={enviar}>
          <label>
            Material
            <select value={elegido} onChange={(e) => setMaterial(e.target.value)}>
              {materiales.map((id) => (
                <option key={id} value={id}>{nombreMaterial(id)}</option>
              ))}
            </select>
          </label>
          <label>
            Kilos aprox.
            <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
          </label>
          <label>
            Zona
            <select value={zona} onChange={(e) => setZona(e.target.value)}>
              {ZONAS.map((z) => <option key={z}>{z}</option>)}
            </select>
          </label>
          <button type="submit" className="publicar">Enviar solicitud</button>
        </form>
      )}
      {aviso && <p className="listo" role="status">{aviso}</p>}
    </div>
  )
}
