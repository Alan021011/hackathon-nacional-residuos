import { useEffect, useMemo, useRef, useState } from 'react'
import MapaRutas from '../map/MapaRutas.jsx'
import Icono from '../components/Icono.jsx'
import { Dona, Mejores, Recolecciones, SERIE, Tendencia } from '../components/Graficos.jsx'
import { camionSvg } from '../map/camion.js'
import { CALENDARIO, DIAS, MUNICIPIOS, SUPUESTOS, ZONAS } from '../data/zonas.js'
import { ESTADOS, ahorro, rutasDe, simular, tocaEn, totales } from '../lib/rutas.js'
import { lugaresEn } from '../lib/lugares.js'
import './rutas.css'

// [id, ícono, nombre, panel que resalta]. Sin panel ni acción propia: todavía no está construido.
const MENU = [
  ['panel', 'panel', 'Panel'],
  ['vivo', 'mapa', 'Mapa en vivo', 'mapa'],
  ['vehiculos', 'camion', 'Vehículos', 'camiones'],
  ['rutas', 'ruta', 'Rutas', 'mejores'],
  ['recolecciones', 'recoleccion', 'Recolecciones', 'recolecciones'],
  ['contenedores', 'bote', 'Contenedores', 'mapa'],
  ['reclamos', null, 'Reclamos'],
  ['personal', null, 'Personal'],
  ['estadisticas', 'estadistica', 'Estadísticas', 'tendencia'],
  ['alertas', 'alerta', 'Alertas', 'camiones'],
  ['reportes', 'reporte', 'Reportes'],
  ['sensores', null, 'Sensores IoT'],
  ['supuestos', 'ajuste', 'Supuestos'],
]
const SIN_HACER = { reclamos: 'reclamo', personal: 'personal', sensores: 'sensor' }

const SEMANA = [1, 2, 3, 4, 5, 6]
const unir = (lista) => lista.join(' y ')
const n1 = (v) => v.toLocaleString('es-BO', { maximumFractionDigits: 1 })

function descargar(municipio, dia, rutas) {
  const filas = [
    ['municipio', 'dia', 'zona', 'estado_simulado', 'paradas', 'km_optimizado', 'km_orden_de_lista'],
    ...rutas.map((r) => [municipio, DIAS[dia], r.nombre, r.estadoNombre, r.paradas.length, r.km, r.kmLista]),
  ]
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(new Blob([`﻿${filas.map((f) => f.join(';')).join('\n')}`], { type: 'text/csv' }))
  enlace.download = `rutas-${municipio}-${DIAS[dia]}.csv`.toLowerCase()
  enlace.click()
  URL.revokeObjectURL(enlace.href)
}

// incrustado: dentro del panel de gestión, que ya trae la marca y el menú lateral.
export default function VistaRutas({ municipioInicial, munis, ir, incrustado = false }) {
  const [ahora, setAhora] = useState(() => new Date())
  const [inicio] = useState(() => Date.now())
  const [municipioId, setMunicipioId] = useState(municipioInicial ?? 'Cochabamba')
  const [dia, setDia] = useState(() => new Date().getDay())
  const [zona, setZona] = useState('todas')
  const [estado, setEstado] = useState('todos')
  const [capa, setCapa] = useState('principales')
  const [inclinado, setInclinado] = useState(true)
  const [seccion, setSeccion] = useState('panel')
  const [brillo, setBrillo] = useState(null)
  const supuestos = useRef(null)

  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 250)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!brillo) return undefined
    const id = setTimeout(() => setBrillo(null), 1600)
    return () => clearTimeout(id)
  }, [brillo])

  const municipio = MUNICIPIOS.find((m) => m.id === municipioId)
  const base = useMemo(() => rutasDe(municipioId), [municipioId])
  const rutas = simular(base, dia, (ahora.getTime() - inicio) / 1000)
  const delDia = rutas.filter((r) => r.activa)
  const toca = CALENDARIO[dia].length ? `Toca ${unir(tocaEn(dia))}` : 'No hay recolección'
  const esHoy = dia === ahora.getDay()

  const resaltadas = rutas
    .filter((r) => (zona === 'todas' || r.zona === zona) && (estado === 'todos' || r.estado === estado))
    .map((r) => r.id)

  const limite = useMemo(
    () => munis?.features.find((f) => f.properties.nombre_dep === 'Cochabamba' && f.properties.nombre_mun === municipioId) ?? null,
    [munis, municipioId],
  )
  const lugares = useMemo(() => lugaresEn(limite), [limite])
  const visibles = useMemo(() => {
    if (capa === 'ninguno') return []
    if (capa === 'cajas') return lugares.filter((l) => l.tipo === 'caja')
    return capa === 'todos' ? lugares : lugares.filter((l) => l.tipo !== 'caja')
  }, [lugares, capa])
  const cuantos = (tipo) => lugares.filter((l) => l.tipo === tipo).length

  const hoy = totales(delDia)
  const lista = totales(delDia, 'kmLista')
  const atendidas = delDia.reduce((s, r) => s + r.hechas, 0)
  const atrasadas = delDia.filter((r) => r.estado === 'retrasada').reduce((s, r) => s + r.falta, 0)
  const totalParadas = totales(base).paradas
  const cuentaEstado = (e) => rutas.filter((r) => r.estado === e).length
  const cubiertas = rutas.filter((r) => r.estado !== 'pendiente' && r.estado !== 'sin').length

  const semana = SEMANA.map((d) => {
    const del = base.filter((r) => CALENDARIO[d].includes(r.zona))
    const programadas = totales(del).paradas
    // Ejemplo: los días anteriores se dan por cumplidos; no hay historial real.
    const completadas = dia === 0 || d < dia ? programadas : d === dia ? atendidas : 0
    return { n: d, dia: DIAS[d].slice(0, 3), valor: ahorro(del), programadas, completadas }
  })

  const indicadores = [
    ['verde', 'bote', 'Paradas del municipio', totalParadas, `${base.length} zonas`],
    ['rojo', 'alerta', 'Paradas atrasadas', atrasadas, 'simulado'],
    ['azul', 'camion', 'Camiones', rutas.length, `${delDia.length} salen ${esHoy ? 'hoy' : 'ese día'}`],
    ['morado', 'ruta', 'Rutas ordenadas', base.length, 'algoritmo, sin IA'],
    ['turquesa', 'ahorro', 'Distancia ahorrada', `${n1(lista.km - hoy.km)} km`, 'vs. orden de lista'],
    ['verde', 'diesel', 'Diésel ahorrado', `${n1(lista.litros - hoy.litros)} L`, 'estimado'],
    ['azul', 'listo', 'Recolecciones', atendidas, `de ${hoy.paradas} · simulado`],
  ]

  const comparacion = [
    ['Distancia total', `${n1(hoy.km)} km`, hoy.km, lista.km],
    ['Tiempo total', `${n1(hoy.horas)} h`, hoy.horas, lista.horas],
    ['Consumo de diésel', `${n1(hoy.litros)} L`, hoy.litros, lista.litros],
    ['Costo de diésel', `Bs ${Math.round(hoy.bs)}`, hoy.bs, lista.bs],
    ['Paradas cubiertas', hoy.paradas, hoy.paradas, hoy.paradas],
  ]

  function elegir(id, panel) {
    if (id === 'supuestos') return supuestos.current.showModal()
    if (id === 'reportes') return descargar(municipio.nombre, dia, rutas)
    setSeccion(id)
    setBrillo(panel ?? null)
    if (id === 'panel') {
      setZona('todas')
      setEstado('todos')
      setCapa('principales')
    }
    if (id === 'contenedores') setCapa('cajas')
    if (id === 'alertas') setEstado('retrasada')
    document.getElementById(`t-${panel}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    return undefined
  }

  const clase = (id, extra) => `t-caja ${extra}${brillo === id ? ' brillo' : ''}`
  const alternarZona = (z) => { setZona((a) => (a === z ? 'todas' : z)); setEstado('todos') }

  return (
    <div className={`tablero${incrustado ? ' incrustado' : ''}`}>
      {!incrustado && (
        <div className="t-marca">
          <span><Icono nombre="hoja" tam={22} /></span>
          <div><strong>CICLO</strong><small>Gestión de residuos</small></div>
        </div>
      )}

      <header className="t-cabeza">
        <div className="t-titulo">
          <h1>OPTIMIZACIÓN DE RUTAS DE RECOLECCIÓN</h1>
          <p>
            <b>{esHoy ? 'Hoy' : 'El'} {DIAS[dia].toLowerCase()} en {municipio.nombre}: {toca}</b>
            <span> · calendario de ejemplo</span>
          </p>
        </div>
        <button type="button" className="t-vivo" onClick={() => supuestos.current.showModal()}>● SIMULACIÓN</button>
        <span className="t-dato">{ahora.toLocaleDateString('es-BO', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <span className="t-dato t-hora">{ahora.toLocaleTimeString('es-BO')}</span>
        <select aria-label="Municipio" value={municipioId} onChange={(e) => { setMunicipioId(e.target.value); setZona('todas'); setEstado('todos') }}>
          {MUNICIPIOS.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
        <select aria-label="Día" value={dia} onChange={(e) => { setDia(Number(e.target.value)); setZona('todas'); setEstado('todos') }}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{DIAS[d]}{d === ahora.getDay() ? ' (hoy)' : ''}</option>)}
        </select>
        {incrustado && (
          <button type="button" className="t-csv" title="Descargar las rutas del día en CSV" onClick={() => descargar(municipio.nombre, dia, rutas)}>
            <Icono nombre="reporte" />CSV
          </button>
        )}
        <button type="button" className="t-campana" title={`${cuentaEstado('retrasada')} ruta retrasada (simulado)`} onClick={() => elegir('alertas', 'camiones')}>
          <Icono nombre="alerta" />
          {cuentaEstado('retrasada') > 0 && <b>{cuentaEstado('retrasada')}</b>}
        </button>
      </header>

      {!incrustado && <nav className="t-menu" aria-label="Secciones del tablero">
        {MENU.map(([id, icono, nombre, panel]) => (
          <button key={id} type="button" aria-current={seccion === id ? 'page' : undefined} disabled={!icono}
            title={icono ? undefined : 'Todavía no está construido'} onClick={() => elegir(id, panel)}>
            <Icono nombre={icono ?? SIN_HACER[id]} />{nombre}{!icono && <em>pronto</em>}
          </button>
        ))}
        <button type="button" className="t-salir" onClick={() => ir('mapa')}><Icono nombre="volver" />Volver a la app</button>
        <div className="t-motor">
          <Icono nombre="motor" tam={28} />
          <div><strong>MOTOR DE RUTAS</strong><span>● Activo</span></div>
        </div>
      </nav>}

      <main className="t-cuerpo">
        <ul className="t-indicadores">
          {indicadores.map(([tono, icono, nombre, valor, nota]) => (
            <li key={nombre} className={tono}>
              <span><Icono nombre={icono} tam={26} /></span>
              <div><small>{nombre}</small><strong>{valor}</strong><em>{nota}</em></div>
            </li>
          ))}
        </ul>

        <section className={clase('mapa', 't-mapa')} id="t-mapa">
          <MapaRutas municipio={municipio} rutas={rutas} resaltadas={resaltadas} limite={limite} lugares={visibles}
            inclinado={inclinado} onInclinar={() => setInclinado((v) => !v)} />
          <div className="t-resumen">
            <h2>RESUMEN DE RUTAS</h2>
            {Object.entries(ESTADOS).map(([id, e]) => (
              <button key={id} type="button" aria-pressed={estado === id} onClick={() => { setEstado((a) => (a === id ? 'todos' : id)); setZona('todas') }}>
                <i style={{ background: e.color }} />{e.plural}<b>{cuentaEstado(id)}</b>
              </button>
            ))}
            <p>Total de paradas<b>{totalParadas}</b></p>
            <p>Cobertura semanal<b>{base.length ? Math.round((cubiertas / base.length) * 100) : 0}%</b></p>
            <p className="t-lugares">🏭 {cuantos('planta')} · 🏪 {cuantos('tienda')} · 🗑️ {cuantos('caja')}<small>lugares reales</small></p>
          </div>
          <div className="t-selectores">
            <select aria-label="Zona" value={zona} onChange={(e) => { setZona(e.target.value); setEstado('todos') }}>
              <option value="todas">Todas las zonas</option>
              {base.map((r) => <option key={r.zona} value={r.zona}>{ZONAS[r.zona].nombre}</option>)}
            </select>
            <select aria-label="Estado" value={estado} onChange={(e) => { setEstado(e.target.value); setZona('todas') }}>
              <option value="todos">Todas las rutas</option>
              {Object.entries(ESTADOS).map(([id, e]) => <option key={id} value={id}>{e.plural}</option>)}
            </select>
            <select aria-label="Lugares de reciclaje" value={capa} onChange={(e) => setCapa(e.target.value)}>
              <option value="principales">Plantas y recicladoras</option>
              <option value="todos">Todos los lugares</option>
              <option value="cajas">Solo contenedores</option>
              <option value="ninguno">Sin lugares</option>
            </select>
          </div>
          <div className="t-simbolos">
            <span><i className="s-base">⌂</i>Base</span>
            {Object.entries(ESTADOS).map(([id, e]) => <span key={id}><i style={{ background: e.color }} />{e.nombre}</span>)}
          </div>
        </section>

        <section className={clase('camiones', 't-seguimiento')} id="t-camiones">
          <h2>CAMIONES EN VIVO <small>simulado</small><button type="button" onClick={() => { setZona('todas'); setEstado('todos') }}>Ver todos</button></h2>
          <ul>
            {[...rutas].sort((a, b) => Number(b.activa) - Number(a.activa)).map((r) => (
              <li key={r.id}>
                <button type="button" aria-pressed={zona === r.zona} onClick={() => alternarZona(r.zona)}>
                  <span className="t-foto" dangerouslySetInnerHTML={{ __html: camionSvg(r.color) }} />
                  <div>
                    <p><strong>Camión {r.camion}</strong><em><i style={{ background: r.color }} />{r.estadoNombre}</em></p>
                    <p><span>{r.nombre}</span><span>{Math.round(r.avance * 100)}%</span></p>
                    <div className="t-barra"><i style={{ width: `${r.avance * 100}%`, background: r.color }} /></div>
                    <p>
                      <span>
                        {r.activa && r.eta !== null && `Sigue: ${r.paradas[r.hechas].calle}`}
                        {r.activa && r.eta === null && 'Volviendo a la base'}
                        {r.estado === 'completada' && 'Ya pasó esta semana'}
                        {r.estado === 'pendiente' && `Pasa el ${r.proximo}`}
                      </span>
                      <span>{r.eta !== null && `en ${r.eta} min`}</span>
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="t-graficos">
          <section className={clase('tendencia', '')} id="t-tendencia">
            <h2>TENDENCIA DE EFICIENCIA<strong>{delDia.length ? `${Math.round(ahorro(delDia))}%` : '—'}</strong></h2>
            <p>Kilómetros ahorrados por día</p>
            <Tendencia datos={semana} elegido={dia} />
          </section>
          <section className={clase('recolecciones', '')} id="t-recolecciones">
            <h2>RECOLECCIONES<small>ejemplo</small></h2>
            <p className="g-leyenda"><span><i style={{ background: SERIE.completadas }} />Completadas</span><span><i style={{ background: SERIE.programadas }} />Programadas</span></p>
            <Recolecciones datos={semana} elegido={dia} />
          </section>
          <section className="t-caja">
            <h2>USO DE CAMIONES<small>simulado</small></h2>
            <Dona centro={rutas.length} rotulo="camiones"
              partes={['enruta', 'retrasada', 'completada', 'pendiente'].map((e) => ({ nombre: ESTADOS[e].nombre, color: ESTADOS[e].color, valor: cuentaEstado(e) }))} />
          </section>
          <section className={clase('mejores', '')} id="t-mejores">
            <h2>MEJORES RUTAS</h2>
            <Mejores rutas={rutas} onElegir={alternarZona} />
          </section>
        </div>

        <section className="t-caja t-comparacion">
          <h2>COMPARACIÓN DE RUTAS<span>optimizado vs. lista</span></h2>
          <table>
            <tbody>
              {comparacion.map(([nombre, valor, despues, antes]) => {
                const cambio = antes ? Math.round((despues / antes - 1) * 100) : null
                return (
                  <tr key={nombre} title={`${nombre}: la barra compara con el orden de lista`}>
                    <th scope="row">{nombre}</th>
                    <td>{valor}</td>
                    <td><div><i style={{ width: `${antes ? (despues / antes) * 100 : 0}%` }} /></div></td>
                    <td className={cambio < 0 ? 'baja' : ''}>{cambio === null ? '—' : `${cambio}%`}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      </main>

      <dialog ref={supuestos} className="t-supuestos">
        <h2>QUÉ ES REAL Y QUÉ ES SUPUESTO</h2>
        <ul>
          <li><b>Real:</b> calles, distancias por calle, límites municipales de referencia y lugares de reciclaje publicados en OpenStreetMap y mapas públicos.</li>
          <li><b>De ejemplo:</b> zonas, paradas, calendario, base y camiones. No hay GPS: el movimiento, los retrasos y las recolecciones son simulados.</li>
          <li><b>Ahorro:</b> compara el orden optimizado con visitar las mismas paradas en el orden de una lista de ejemplo. No es la ruta que hoy usa el municipio.</li>
          <li><b>Cálculo:</b> {SUPUESTOS.litrosPorKm} L por km, Bs {SUPUESTOS.bsPorLitro} por litro, {SUPUESTOS.kmPorHora} km/h y {SUPUESTOS.minutosPorParada} min por parada.</li>
          <li><b>Orden de las rutas:</b> vecino más cercano + 2-opt. No usa inteligencia artificial.</li>
        </ul>
        <form method="dialog"><button type="submit">Entendido</button></form>
      </dialog>
    </div>
  )
}
