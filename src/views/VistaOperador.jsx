import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { useContenedores } from '../datos/useContenedores.js'
import { planificar, FACTOR_CALLES, CAPACIDAD_CAMION_KG } from '../lib/rutaRecojo.js'
import { revisarConIa, revisarConRegla } from '../ai/contaminacion.js'
import './contenedores.css'

const kg = (n) => `${(Math.round(n * 10) / 10).toLocaleString('es-BO')} kg`
const kmTexto = (n) => `${n.toLocaleString('es-BO', { maximumFractionDigits: 1 })} km`
const TEXTO = { limpio: 'Limpio', contaminado: 'Contaminado', dudoso: 'No está segura' }

function MapaRuta({ centro, paradas }) {
  const caja = useRef(null)
  const mapa = useRef(null)
  const capa = useRef(null)

  useEffect(() => {
    mapa.current = L.map(caja.current).setView([centro.lat, centro.lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa.current)
    capa.current = L.layerGroup().addTo(mapa.current)
    return () => mapa.current.remove()
  }, [centro.lat, centro.lng])

  useEffect(() => {
    const g = capa.current
    g.clearLayers()
    const puntos = [centro, ...paradas, centro].map((p) => [p.lat, p.lng])
    if (paradas.length) L.polyline(puntos, { color: '#07321f', weight: 4, dashArray: '8 8' }).addTo(g)
    L.marker([centro.lat, centro.lng], {
      icon: L.divIcon({ className: 'parada-icono parada-centro', html: 'C', iconSize: [30, 30] }),
    }).bindTooltip(centro.nombre).addTo(g)
    paradas.forEach((p, i) =>
      L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'parada-icono', html: String(i + 1), iconSize: [30, 30] }) })
        .bindTooltip(`${i + 1}. ${p.id} · ${kg(p.peso)}`)
        .addTo(g),
    )
    mapa.current.fitBounds(L.latLngBounds(puntos).pad(0.25))
  }, [centro, paradas])

  return <div ref={caja} className="panel-mapa" aria-label="Mapa de la ruta" />
}

// Recojo en una parada: foto (opcional) revisada por la IA y por la regla, confirmación de la persona y kg pesados.
function Recojo({ parada, alConfirmar, alCancelar }) {
  const [foto, setFoto] = useState(null)
  const [ia, setIa] = useState(null)
  const [regla, setRegla] = useState(null)
  const [cargaModelo, setCargaModelo] = useState(null)
  const [confirmada, setConfirmada] = useState(null)
  const [peso, setPeso] = useState(String(parada.peso))
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => foto && URL.revokeObjectURL(foto), [foto])

  async function alElegir(e) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    const url = URL.createObjectURL(archivo)
    setFoto(url)
    setIa(null)
    setRegla(null)
    setConfirmada(null)
    setError('')
    revisarConRegla(url).then(setRegla).catch(() => setRegla(null))
    try {
      setCargaModelo(0)
      setIa(await revisarConIa(url, setCargaModelo))
    } catch {
      setError('No se pudo usar la IA en este celular. Decide tú mirando la foto.')
    } finally {
      setCargaModelo(null)
    }
  }

  async function confirmar() {
    const kgRetirado = Number(peso.replace(',', '.'))
    if (!Number.isFinite(kgRetirado) || kgRetirado < 0) return setError('Anota los kg retirados.')
    if (foto && !confirmada) return setError('Confirma si el bote estaba limpio o contaminado.')
    setEnviando(true)
    try {
      await alConfirmar({ kg: kgRetirado, revision: confirmada ? { ia, regla, confirmada } : null })
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <div className="recojo">
      <label className="subir">
        {foto ? 'Cambiar foto' : 'Foto del contenido'}
        <input type="file" accept="image/*" capture="environment" onChange={alElegir} />
      </label>
      {foto && (
        <div className="recojo-revision">
          <img src={foto} alt="Contenido del contenedor" />
          <div>
            <p>
              <b>IA:</b>{' '}
              {ia ? `${TEXTO[ia.sugerida]} (${Math.round(ia.confianza * 100)}%)` : cargaModelo != null ? `analizando… ${cargaModelo ? `${cargaModelo}% del modelo` : ''}` : '—'}
            </p>
            <p><b>Regla sin IA:</b> {regla ? TEXTO[regla] : '…'}</p>
            <p className="recojo-pregunta">¿Qué ves tú?</p>
            <div className="contenedor-acciones">
              {['limpio', 'contaminado'].map((v) => (
                <button key={v} type="button" className={confirmada === v ? 'principal' : ''} aria-pressed={confirmada === v} onClick={() => setConfirmada(v)}>
                  {TEXTO[v]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <label className="recojo-kg">
        Kg retirados (balanza del camión)
        <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} />
        <small>El contenedor marcaba {kg(parada.peso)}.</small>
      </label>
      {error && <p className="alerta" role="alert">{error}</p>}
      <div className="contenedor-acciones">
        <button type="button" className="principal" disabled={enviando} onClick={confirmar}>Confirmar recojo</button>
        <button type="button" onClick={alCancelar}>Cancelar</button>
      </div>
    </div>
  )
}

export default function VistaOperador() {
  const { panel, error, recoger } = useContenedores()
  const [abierta, setAbierta] = useState(null)
  const [hecho, setHecho] = useState('')

  const esperando = useMemo(() => panel?.contenedores.filter((c) => c.alerta) ?? [], [panel])
  const ruta = useMemo(() => (panel ? planificar(panel.centro, esperando) : null), [panel, esperando])

  if (!panel) return <main className="vista"><p className="vacio">{error || 'Cargando ruta…'}</p></main>

  const ahorro = ruta.kmUnoPorUno > 0 ? Math.round((1 - ruta.km / ruta.kmUnoPorUno) * 100) : 0

  return (
    <main className="vista panel-ciclo">
      <h2>Ruta del operador</h2>
      <p className="nota-simulacion">
        La ruta junta los contenedores que pidieron recojo, sale del centro y vuelve. Orden: vecino más cercano + 2-opt
        (sin IA). Distancias en línea recta × {FACTOR_CALLES} por las calles: son estimaciones. Camión de {CAPACIDAD_CAMION_KG} kg (supuesto).
      </p>
      {error && <p className="alerta" role="alert">{error}</p>}
      {hecho && <p className="aviso-ok" role="status">{hecho}</p>}

      <div className="panel-cifras">
        <div><b>{ruta.paradas.length}</b><span>paradas</span></div>
        <div><b>{kmTexto(ruta.km)}</b><span>ruta agrupada</span></div>
        <div><b>{kmTexto(ruta.kmUnoPorUno)}</b><span>un viaje por contenedor{ruta.paradas.length > 1 ? ` (−${ahorro}% agrupando)` : ''}</span></div>
        <div><b>{kg(ruta.kgEstimados)}</b><span>a recoger (estimado)</span></div>
        <div><b>{kg(panel.carga.kg)}</b><span>en el camión ({panel.carga.n} recojos)</span></div>
      </div>

      <div className="panel-cuerpo">
        <MapaRuta centro={panel.centro} paradas={ruta.paradas} />
        <div className="contenedores">
          {ruta.paradas.length === 0 && <p className="vacio">No hay contenedores esperando recojo.</p>}
          {ruta.paradas.map((p, i) => (
            <article key={p.id} className={`contenedor contenedor-${p.estado}`}>
              <h4>
                <span>{i + 1}. {p.id}</span>
                <span className="etiqueta-estado">{kg(p.peso)}</span>
              </h4>
              <small>{p.nombre} · {p.lugar}</small>
              {abierta === p.id ? (
                <Recojo
                  parada={p}
                  alCancelar={() => setAbierta(null)}
                  alConfirmar={async ({ kg: retirado, revision }) => {
                    await recoger(p.id, { kg: retirado, revision })
                    setAbierta(null)
                    setHecho(`${p.id}: ${kg(retirado)} cargados al camión.`)
                  }}
                />
              ) : (
                <div className="contenedor-acciones">
                  <button type="button" className="principal" onClick={() => { setAbierta(p.id); setHecho('') }}>Llegué: recoger</button>
                </div>
              )}
            </article>
          ))}
          {ruta.esperan.length > 0 && <p className="vacio">No entran en este viaje: {ruta.esperan.map((p) => p.id).join(', ')}.</p>}
          {panel.carga.n > 0 && (
            <a className="subir" href="#centro">Entregar {kg(panel.carga.kg)} en el centro</a>
          )}
        </div>
      </div>
    </main>
  )
}
