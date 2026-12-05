import { bs, nombreMaterial } from '../data/recolectores.js'
import PedirRecojo from './PedirRecojo.jsx'

export default function Ficha({ punto, onClose, onPedir }) {
  const esPlanta = punto.tipo === 'planta'
  const ruta = `https://www.openstreetmap.org/directions?to=${punto.lat}%2C${punto.lng}`
  return (
    <article className="ficha">
      <header>
        <p>Punto de muestra</p>
        <button type="button" onClick={onClose} aria-label="Cerrar ficha">Cerrar</button>
      </header>
      <div className="foto" aria-hidden="true">{esPlanta ? '🏭' : '♻️'}</div>
      <h3>{punto.nombre}</h3>
      <p className="donde">{punto.etiqueta} · {punto.departamento}</p>
      {esPlanta ? (
        <p className="viaje si">Recibe: {punto.recibe.map(nombreMaterial).join(', ')}.</p>
      ) : (
        <>
          <p className={punto.transporte ? 'viaje si' : 'viaje no'}>
            {punto.transporte ? 'Tiene transporte. Pasa a recoger.' : 'Sin transporte. Tú llevas el material.'}
          </p>
          <dl>
            {Object.entries(punto.precios).map(([id, precio]) => (
              <div key={id}>
                <dt>{nombreMaterial(id)}</dt>
                <dd>Bs {bs(precio)} /kg</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <a className="ruta" href={ruta} target="_blank" rel="noreferrer">📍 Cómo llegar</a>
      {!esPlanta && punto.transporte && <PedirRecojo key={punto.id} recolector={punto} onPedir={onPedir} />}
    </article>
  )
}
