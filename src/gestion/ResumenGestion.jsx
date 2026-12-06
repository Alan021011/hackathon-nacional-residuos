// Resumen del panel de gestión: cifras de la demo, contenedores, alertas, reportes y el ciclo completo de un vistazo.
import { useEffect, useMemo, useState } from 'react'
import Icono from '../components/Icono.jsx'
import { useContenedores } from '../datos/useContenedores.js'
import { rutasDe, totales } from '../lib/rutas.js'
import { locale, t, useIdioma } from '../i18n/idioma.js'
import { TIPO_REPORTE, useReportes } from './useReportes.js'

const ESTADO = {
  normal: ['Con espacio', 'verde'],
  advertencia: ['Llenándose', 'ambar'],
  listo: ['Listo para recoger', 'rojo'],
}

const num = (n) => n.toLocaleString(locale(), { maximumFractionDigits: 1 })
const hora = (iso) => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export default function ResumenGestion({ ir }) {
  useIdioma()
  const { panel, error } = useContenedores()
  const reportes = useReportes()
  // Ahorro de las rutas de ejemplo de Cercado en una semana: orden optimizado contra orden de lista.
  const semana = useMemo(() => {
    const base = rutasDe('Cochabamba')
    const opt = totales(base)
    const lista = totales(base, 'kmLista')
    return { km: lista.km - opt.km, litros: lista.litros - opt.litros, bs: lista.bs - opt.bs, rutas: base.length }
  }, [])
  const [, tic] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tic((n) => n + 1), 30000)
    return () => clearInterval(id)
  }, [])

  if (!panel) return <p className="g-cargando">{t(error || 'Cargando contenedores…')}</p>

  const tot = panel.totales
  const abiertas = panel.alertas.filter((a) => !a.atendida)
  const esperan = panel.contenedores.filter((c) => c.alerta).length
  const nombreDe = (id) => panel.contenedores.find((c) => c.id === id)?.nombre ?? id

  const indicadores = [
    ['verde', 'bote', 'Contenedores conectados', panel.contenedores.length, t('red CICLO')],
    ['rojo', 'alerta', 'Esperan recojo', esperan, t('desde el {n}%', { n: 80 })],
    ['azul', 'recoleccion', 'Kg depositados', num(tot.depositadoKg), t(tot.depositos === 1 ? '{n} depósito' : '{n} depósitos', { n: tot.depositos })],
    ['morado', 'camion', 'Kg recogidos', num(tot.recogidoKg), t(tot.recojos === 1 ? '{n} recojo' : '{n} recojos', { n: tot.recojos })],
    ['turquesa', 'hoja', 'Kg recibidos para valorizar', num(tot.recibidoKg), t('en el centro')],
    ['naranja', 'reclamo', 'Kg rechazados', num(tot.rechazadoKg), t('plástico y otros')],
  ]

  const pasos = [
    ['bote', 'Depósito', tot.depositos, 'contenedores'],
    ['alerta', 'Alerta', panel.alertas.length, 'contenedores'],
    ['camion', 'Recojo', tot.recojos, 'recoleccion'],
    ['hoja', 'BioCentro', tot.entregas, 'centro'],
  ]

  return (
    <div className="resumen">
      <ul className="g-indicadores">
        {indicadores.map(([tono, icono, nombre, valor, nota]) => (
          <li key={nombre} className={tono}>
            <span><Icono nombre={icono} tam={24} /></span>
            <div><small>{t(nombre)}</small><strong>{valor}</strong><em>{nota}</em></div>
          </li>
        ))}
      </ul>

      <section className="g-caja r-contenedores">
        <h2>{t('Contenedores en vivo')}<button type="button" onClick={() => ir('gestion/contenedores')}>{t('Ver todos')}</button></h2>
        <ul>
          {panel.contenedores.map((c) => {
            const [texto, tono] = ESTADO[c.estado] ?? ESTADO.normal
            return (
              <li key={c.id} className={tono}>
                <div className="r-fila">
                  <strong>{c.id}</strong>
                  <span>{t(c.nombre)}</span>
                  <em>{t(texto)}</em>
                </div>
                <div className="r-barra" role="img" aria-label={t('{n}% lleno', { n: Math.round(c.nivel * 100) })}>
                  <i style={{ width: `${Math.min(100, c.nivel * 100)}%` }} />
                  <u style={{ left: `${c.umbral * 100}%` }} />
                </div>
                <small>{t('{a} de {b} kg', { a: num(c.peso), b: c.capacidadKg })} · {Math.round(c.nivel * 100)}% · {t(c.lugar)}</small>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="g-caja r-alertas">
        <h2>{t('Alertas de recojo')}{abiertas.length > 0 && <b className="r-insignia">{abiertas.length}</b>}</h2>
        {abiertas.length === 0 ? (
          <p className="r-vacio">{t('Ningún contenedor espera recojo.')}</p>
        ) : (
          <ul>
            {abiertas.slice(0, 4).map((a) => (
              <li key={a.id}>
                <Icono nombre="alerta" />
                <div><strong>{a.contenedor} · {t(nombreDe(a.contenedor))}</strong><small>{t('llegó a {kg} a las {h}', { kg: `${num(a.peso)} kg`, h: hora(a.creada) })}</small></div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="r-accion" onClick={() => ir('gestion/recoleccion')} disabled={!abiertas.length && !panel.carga.n}>
          <Icono nombre="ruta" />{t('Ir a la ruta del operador')}
        </button>
      </section>

      <section className="g-caja r-reportes">
        <h2>{t('Reportes de vecinos')}<button type="button" onClick={() => ir('gestion/reportes')}>{t('Ver todos')}</button></h2>
        {reportes === null ? (
          <p className="r-vacio">{t('Cargando…')}</p>
        ) : reportes.length === 0 ? (
          <p className="r-vacio">{t('Todavía no hay reportes. Los vecinos los envían desde CICLO MAPS.')}</p>
        ) : (
          <ul>
            {reportes.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Icono nombre="reclamo" />
                <div><strong>{t(TIPO_REPORTE[r.tipo] ?? r.tipo)}</strong><small>{hora(r.creado)}{r.nota ? ` · ${r.nota}` : ''}</small></div>
                <em>{t('Sin verificar')}</em>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="g-caja r-flujo">
        <h2>{t('Flujo del ciclo')}<small>{t('demo')}</small></h2>
        <ol>
          {pasos.map(([icono, nombre, valor, destino], i) => (
            <li key={nombre}>
              <button type="button" onClick={() => ir(`gestion/${destino}`)}>
                <span><Icono nombre={icono} tam={22} /></span>
                <strong>{valor}</strong>
                <small>{t(nombre)}</small>
              </button>
              {i < pasos.length - 1 && <i aria-hidden="true">→</i>}
            </li>
          ))}
        </ol>
        <p>{t('Lo aceptado queda recibido para tratamiento: convertirlo en abono, biogás o alimento tarda semanas, así que todavía no se cuenta como aprovechado.')}</p>
      </section>

      <section className="g-caja r-rutas">
        <h2>{t('Rutas de ejemplo · Cercado')}<button type="button" onClick={() => ir('gestion/rutas')}>{t('Abrir')}</button></h2>
        <dl>
          <div><dt>{t('Distancia ahorrada por semana')}</dt><dd>{num(semana.km)} km</dd></div>
          <div><dt>{t('Diésel ahorrado por semana')}</dt><dd>{num(semana.litros)} L</dd></div>
          <div><dt>{t('Costo de diésel evitado')}</dt><dd>Bs {Math.round(semana.bs)}</dd></div>
        </dl>
        <p>{t('{n} rutas ordenadas con vecino más cercano + 2-opt (sin IA), comparadas con el orden de una lista de ejemplo.', { n: semana.rutas })}</p>
      </section>
    </div>
  )
}
