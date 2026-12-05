import { bs, nombreMaterial } from '../data/recolectores.js'
import PedirRecojo from './PedirRecojo.jsx'
import Recibe from './Recibe.jsx'

export default function Ficha({ punto, onClose, onPedir }) {
  const esSitio = Boolean(punto.tipo)
  const clase = { planta: 'Planta', caja: 'Punto chico', tienda: 'Recicladora' }[punto.tipo] ?? 'Tienda'
  const icono = { planta: '🏭', caja: '♻️', tienda: '🏪' }[punto.tipo] ?? '🏪'
  const ruta = `https://www.openstreetmap.org/directions?to=${punto.lat}%2C${punto.lng}`
  return (
    <article className="ficha">
      <header>
        <p>{punto.real ? clase : 'Tu publicación'}</p>
        <button type="button" onClick={onClose} aria-label="Cerrar ficha">Cerrar</button>
      </header>
      <div className="foto" aria-hidden="true">{icono}</div>
      <h3>{punto.nombre}</h3>
      {punto.direccion && <p className="donde">{punto.direccion}</p>}
      <p className="donde">{punto.etiqueta} · {punto.departamento}</p>
      {esSitio ? (
        <>
          <p className="viaje si">Recibe:</p>
          <Recibe ids={punto.recibe} />
          <dl>
            <div><dt>Horario</dt><dd>{punto.horario}</dd></div>
            <div><dt>Cómo entregar</dt><dd>{punto.como}</dd></div>
            <div><dt>No recibe</dt><dd>{punto.noRecibe}</dd></div>
          </dl>
        </>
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
      <a className="ruta" href={ruta} target="_blank" rel="noreferrer">Cómo llegar</a>
      {punto.real && <p className="aviso">Dato público. Confirma horario y material antes de ir.</p>}
      {!esSitio && punto.transporte && <PedirRecojo key={punto.id} recolector={punto} onPedir={onPedir} />}
    </article>
  )
}
