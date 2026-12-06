// "Datos, IA y costos": qué guarda CICLO, dónde usa IA y quién decide, qué no está probado y cuánto cuesta.
import { Suspense, lazy, useState } from 'react'
import * as ES from '../data/transparencia.js'
import * as EN from '../data/transparencia.en.js'
import { locale, segun, t, useIdioma } from '../i18n/idioma.js'
import './inicio.css'
import './datos.css'

// Trae el modelo de IA: se carga solo al llegar a esa parte.
const EvaluacionContaminacion = lazy(() => import('../components/EvaluacionContaminacion.jsx'))

const bs = (n) => n.toLocaleString(locale())
// La app usa el # de la dirección para elegir la pestaña: el índice baja a la sección sin tocarlo.
const ir = (id) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
const suma = (lista, k) => lista.reduce((s, x) => s + x[k], 0)

function TablaCosto({ titulo, lista, cantidad }) {
  const min = suma(lista, 'min')
  const max = suma(lista, 'max')
  return (
    <div className="tarjeta-zona costo">
      <h3>{titulo}</h3>
      <table>
        <caption className="sr">{titulo}: {t('costo por contenedor en bolivianos')}</caption>
        <thead><tr><th scope="col">{t('Pieza')}</th><th scope="col">Bs</th></tr></thead>
        <tbody>
          {lista.map((x) => (
            <tr key={x.item}>
              <td>{x.item}{x.nota && <small> · {x.nota}</small>}</td>
              <td>{x.max ? `${bs(x.min)}–${bs(x.max)}` : '0'}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">{t('Por contenedor')}</th><td>{bs(min)}–{bs(max)}</td></tr>
          <tr><th scope="row">{t('Para {n} contenedores', { n: cantidad })}</th><td>{bs(min * cantidad)}–{bs(max * cantidad)}</td></tr>
        </tfoot>
      </table>
    </div>
  )
}

export default function VistaDatos() {
  const [cantidad, setCantidad] = useState(20)
  useIdioma()
  const { COSTO_CONTENEDOR, COSTO_OPERACION, DATOS, MODULOS_IA, PENDIENTE, QUIEN_PAGA, SERVICIOS, SIN_IA } = segun(ES, EN)

  return (
    <main className="inicio datos">
      <header className="datos-heroe">
        <p className="antetitulo">{t('Transparencia')}</p>
        <h1>{t('Datos, IA y costos de CICLO')}</h1>
        <p>{t('Qué guardamos, dónde usamos inteligencia artificial, quién decide al final, qué no está probado todavía y cuánto cuesta.')}</p>
        <nav className="datos-indice" aria-label={t('Secciones')}>
          <button type="button" onClick={() => ir('d-datos')}>{t('Datos')}</button>
          <button type="button" onClick={() => ir('d-ia')}>{t('IA')}</button>
          <button type="button" onClick={() => ir('d-limites')}>{t('Límites')}</button>
          <button type="button" onClick={() => ir('d-costos')}>{t('Costos')}</button>
        </nav>
      </header>

      <section className="seccion" id="d-datos" aria-labelledby="t-datos">
        <p className="antetitulo">{t('Privacidad')}</p>
        <h2 id="t-datos">{t('Qué datos guardamos')}</h2>
        <p className="destacado">{t('No pedimos nombre, teléfono ni correo en ninguna parte. Las fotos se revisan en el dispositivo y no se suben.')}</p>
        <div className="tabla-scroll" tabIndex={0} role="region" aria-labelledby="t-datos">
          <table className="tabla-datos">
            <thead><tr><th scope="col">{t('Dato')}</th><th scope="col">{t('Qué contiene')}</th><th scope="col">{t('Dónde queda')}</th><th scope="col">{t('Cuánto tiempo')}</th></tr></thead>
            <tbody>
              {DATOS.map((d) => (
                <tr key={d.que}><th scope="row">{d.que}</th><td data-titulo={t('Qué contiene')}>{d.detalle}</td><td data-titulo={t('Dónde queda')}>{d.donde}</td><td data-titulo={t('Cuánto tiempo')}>{d.cuanto}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>{t('Servicios de terceros')}</h3>
        <ul className="lista-servicios">
          {SERVICIOS.map((s) => (
            <li key={s.nombre} className="tarjeta-zona"><b>{s.nombre}</b><span>{s.para}</span><small>{t('Recibe:')} {s.recibe}</small></li>
          ))}
        </ul>
      </section>

      <section className="seccion seccion-oscura" id="d-ia" aria-labelledby="t-ia">
        <p className="antetitulo">{t('Inteligencia artificial')}</p>
        <h2 id="t-ia">{t('La IA sugiere, una persona decide')}</h2>
        <p>{t('Toda la IA corre en el celular o en la laptop: no hay costo por uso ni se envían fotos a otra empresa. Ningún modelo fue ajustado con datos propios todavía.')}</p>
        <div className="modulos-ia">
          {MODULOS_IA.map((m) => (
            <article key={m.nombre} className="modulo-ia">
              <h3>{m.nombre}</h3>
              <dl>
                <div><dt>{t('Modelo')}</dt><dd>{m.modelo}</dd></div>
                <div><dt>{t('Dónde corre')}</dt><dd>{m.donde}</dd></div>
                <div><dt>{t('Quién decide')}</dt><dd>{m.decide}</dd></div>
                <div><dt>{t('Contra qué se compara')}</dt><dd>{m.compara}</dd></div>
                <div><dt>{t('Lo que no sabemos')}</dt><dd>{m.limite}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        <div className="tarjeta-eval">
          <Suspense fallback={<p>{t('Cargando la evaluación…')}</p>}>
            <EvaluacionContaminacion />
          </Suspense>
        </div>
        <h3>{t('Dónde no usamos IA, a propósito')}</h3>
        <ul className="sin-ia">
          {SIN_IA.map((s) => <li key={s.que}><b>{s.que}:</b> {s.por}</li>)}
        </ul>
      </section>

      <section className="seccion" id="d-limites" aria-labelledby="t-limites">
        <p className="antetitulo">{t('Honestidad')}</p>
        <h2 id="t-limites">{t('Lo que todavía no está probado')}</h2>
        <ul className="pendientes">
          {PENDIENTE.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <p className="tenue">{t('Cada dato del mapa lleva una etiqueta: oficial, provisional, aproximado, comunitario, ejemplo, simulado o sin datos. Los camiones del mapa son simulados y lo dicen.')}</p>
      </section>

      <section className="seccion" id="d-costos" aria-labelledby="t-costos">
        <p className="antetitulo">{t('Viabilidad')}</p>
        <h2 id="t-costos">{t('Cuánto cuesta')}</h2>
        <p className="aviso-estimado"><b>{t('Rangos estimados para planificar, no cotizaciones.')}</b> {t('Hay que confirmarlos con proveedores locales.')}</p>
        <label className="cantidad">
          {t('¿Cuántos contenedores?')}
          <input type="number" min="1" max="1000" inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))} />
        </label>
        <div className="costos">
          <TablaCosto titulo={t('Versión demo (NFC)')} lista={COSTO_CONTENEDOR.demo} cantidad={cantidad} />
          <TablaCosto titulo={t('Versión real (sensor de peso)')} lista={COSTO_CONTENEDOR.real} cantidad={cantidad} />
        </div>
        <h3>{t('Costo de operación')}</h3>
        <ul className="lista-servicios">
          {COSTO_OPERACION.map((c) => (
            <li key={c.item} className="tarjeta-zona"><b>{c.item}</b><span>{c.detalle}</span><small>{c.costo}</small></li>
          ))}
        </ul>
        <h3>{t('Quién podría pagar')}</h3>
        <p className="tenue">{t('Por decidir: son opciones, no acuerdos.')}</p>
        <ul className="lista-servicios">
          {QUIEN_PAGA.map((q) => (
            <li key={q.quien} className="tarjeta-zona"><b>{q.quien}</b><span>{q.por}</span></li>
          ))}
        </ul>
      </section>
    </main>
  )
}
