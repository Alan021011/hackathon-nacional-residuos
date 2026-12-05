import { nombreMaterial } from '../data/recolectores.js'

export default function Recibe({ ids }) {
  return (
    <span className="recibe">
      {ids.map((id) => <span key={id}>{nombreMaterial(id)}</span>)}
    </span>
  )
}
