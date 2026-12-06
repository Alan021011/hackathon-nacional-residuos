import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'
import { CONTENEDORES_DEMO, debeAlertar, estado, llenadoSimulado } from './contenedores.js'
import { trazarRuta } from './trazado.js'

let servidor, base, db, eventos

before(async () => {
  db = abrirBase(':memory:')
  db.sembrarContenedores(CONTENEDORES_DEMO)
  ;({ app: servidor, eventos } = crearApp(db))
  servidor = servidor.listen(0)
  await new Promise((r) => servidor.once('listening', r))
  base = `http://localhost:${servidor.address().port}/api`
})

after(() => {
  eventos.cerrarTodos()
  servidor.close()
  db.cerrar()
})

const post = (ruta, cuerpo) =>
  fetch(`${base}${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
const deposito = (id, extra = {}) => post('/contenedores/REST-001/depositos', { id, fuente: 'nfc-simulado', ...extra })

test('estado según el nivel: normal, advertencia desde 50% y listo desde el umbral', () => {
  assert.equal(estado(4, 10, 0.8), 'normal')
  assert.equal(estado(5, 10, 0.8), 'advertencia')
  assert.equal(estado(8, 10, 0.8), 'listo')
  assert.equal(debeAlertar({ pesoKg: 9, capacidadKg: 10, umbral: 0.8, alertaAbierta: true }), false)
})

test('cada toque suma el peso configurado y al cruzar el umbral abre una sola alerta', async () => {
  const pasos = []
  for (const id of ['t1', 't2', 't3', 't4', 't5']) {
    const r = await (await deposito(id)).json()
    pasos.push([r.contenedor.peso, r.contenedor.estado, !!r.alerta])
  }
  assert.deepEqual(pasos, [
    [2, 'normal', false],
    [4, 'normal', false],
    [6, 'advertencia', false],
    [8, 'listo', true],
    [10, 'listo', false], // sigue lleno, pero no duplica la alerta
  ])
  const panel = await (await fetch(`${base}/contenedores`)).json()
  assert.equal(panel.alertas.filter((a) => a.contenedor === 'REST-001').length, 1)
})

test('la misma lectura enviada dos veces se cuenta una sola vez', async () => {
  const r = await deposito('t5')
  assert.equal(r.status, 200)
  assert.equal((await r.json()).contenedor.peso, 10)
})

test('el recojo registra lo retirado, vacía el contenedor y cierra la alerta', async () => {
  const r = await (await post('/contenedores/REST-001/recojos', { id: 'r1' })).json()
  assert.equal(r.kg, 10)
  assert.equal(r.contenedor.peso, 0)
  assert.equal(r.contenedor.alerta, null)
  const panel = await (await fetch(`${base}/contenedores`)).json()
  assert.deepEqual(
    { depositado: panel.totales.depositadoKg, recogido: panel.totales.recogidoKg },
    { depositado: 10, recogido: 10 },
  )
  // Después del recojo, un nuevo llenado vuelve a alertar.
  for (const id of ['u1', 'u2', 'u3', 'u4']) await deposito(id)
  const otra = await (await fetch(`${base}/contenedores`)).json()
  assert.equal(otra.alertas.filter((a) => a.contenedor === 'REST-001').length, 2)
})

test('rechaza contenedores que no existen y datos inválidos', async () => {
  assert.equal((await post('/contenedores/NADA/depositos', { id: 'x', fuente: 'nfc-simulado' })).status, 404)
  assert.equal((await deposito('y', { fuente: 'inventada' })).status, 400)
  assert.equal((await deposito('z', { kg: -3 })).status, 400)
})

test('el recojo guarda los kg pesados por el operador y la revisión de la foto', async () => {
  for (const id of ['v1', 'v2', 'v3', 'v4']) await post('/contenedores/REST-002/depositos', { id, fuente: 'nfc-simulado' })
  const revision = { ia: { sugerida: 'contaminado', confianza: 0.71 }, regla: 'limpio', confirmada: 'contaminado' }
  const r = await (await post('/contenedores/REST-002/recojos', { id: 'r2', kg: 7.4, revision })).json()
  assert.equal(r.kg, 7.4)
  const panel = await (await fetch(`${base}/contenedores`)).json()
  const guardado = panel.recojos.find((x) => x.id === 'r2')
  assert.deepEqual(guardado.revision, revision)
  assert.equal(guardado.estimado, 8)
  assert.equal((await post('/contenedores/REST-002/recojos', { id: 'r3', revision: { confirmada: 'quizas' } })).status, 400)
})

test('el centro recibe toda la carga pendiente una sola vez', async () => {
  const antes = await (await fetch(`${base}/contenedores`)).json()
  assert.ok(antes.carga.n >= 2)
  const r = await post('/entregas', { id: 'e1', kgRecibido: 15, kgRechazado: 2.4 })
  assert.equal(r.status, 201)
  const despues = await (await fetch(`${base}/contenedores`)).json()
  assert.equal(despues.carga.n, 0)
  assert.equal(despues.totales.recibidoKg, 15)
  assert.equal(despues.totales.rechazadoKg, 2.4)
  assert.equal((await post('/entregas', { id: 'e1', kgRecibido: 15, kgRechazado: 2.4 })).status, 200) // reintento
  assert.equal((await post('/entregas', { id: 'e2', kgRecibido: 5, kgRechazado: 0 })).status, 409) // nada que entregar
})

test('reiniciar la demo deja los contenedores vacíos y borra depósitos, recojos, entregas y reportes', async () => {
  await post('/contenedores/REST-002/depositos', { id: 'reinicio-dep-1', fuente: 'nfc-simulado' })
  await post('/reportes', { id: 'reinicio-rep-1', tipo: 'basural', lat: -17.78, lng: -63.18 })
  const r = await post('/demo/reiniciar', {})
  assert.equal(r.status, 200)
  const panel = await (await fetch(`${base}/contenedores`)).json()
  assert.ok(panel.contenedores.every((c) => c.nivel === 0 && !c.alerta))
  assert.deepEqual([panel.totales.depositos, panel.totales.recojos, panel.totales.entregas], [0, 0, 0])
  assert.equal(panel.alertas.length, 0)
  const { reportes } = await (await fetch(`${base}/reportes`)).json()
  assert.equal(reportes.length, 0)
  // Se puede volver a usar enseguida.
  assert.equal((await post('/contenedores/REST-002/depositos', { id: 'reinicio-dep-1', fuente: 'nfc-simulado' })).status, 201)
})

test('la app completa también da el enlace público para el QR de En vivo', async () => {
  process.env.URL_PUBLICA = 'https://ejemplo.trycloudflare.com'
  try {
    const r = await fetch(`${base}/enlace`)
    assert.equal(r.status, 200)
    assert.deepEqual(await r.json(), { url: 'https://ejemplo.trycloudflare.com' })
  } finally {
    delete process.env.URL_PUBLICA
  }
})

test('la simulación llena los contenedores de ejemplo sin tocar los que se dejan para NFC', async () => {
  await post('/demo/reiniciar', {})
  const r = await post('/demo/llenar', { excluir: ['REST-001', 'REST-002'] })
  assert.equal(r.status, 200)
  const { llenados, alertas } = await r.json()
  assert.ok(!llenados.some((x) => x.id === 'REST-001' || x.id === 'REST-002'))
  assert.ok(alertas.includes('MKT-001') && alertas.includes('REST-005'))
  assert.ok(!alertas.includes('COL-001'), 'COL-001 queda al 30%, sin alerta')
  const { contenedores } = await (await fetch(`${base}/contenedores`)).json()
  assert.equal(contenedores.find((c) => c.id === 'REST-001').peso, 0)
  // Repetir no suma más: ya están en su nivel.
  const otra = await (await post('/demo/llenar', { excluir: ['REST-001', 'REST-002'] })).json()
  assert.equal(otra.llenados.length, 0)
})

test('llenadoSimulado no resta peso a un contenedor más lleno', () => {
  assert.deepEqual(llenadoSimulado([{ id: 'COL-001', capacidadKg: 20, peso: 15 }]), [])
  assert.deepEqual(llenadoSimulado([{ id: 'COL-001', capacidadKg: 20, peso: 0 }]), [{ id: 'COL-001', kg: 6 }])
})

test('el trazado usa OSRM y, si falla, líneas rectas', async () => {
  const puntos = [{ lat: -17.41, lng: -66.13 }, { lat: -17.39, lng: -66.15 }]
  const osrm = async () => ({
    ok: true,
    json: async () => ({ code: 'Ok', routes: [{ distance: 3456, duration: 600, geometry: { coordinates: [[-66.13, -17.41], [-66.14, -17.4], [-66.15, -17.39]] } }] }),
  })
  const bien = await trazarRuta(puntos, { buscar: osrm })
  assert.equal(bien.fuente, 'osrm')
  assert.deepEqual(bien.linea[1], [-17.4, -66.14])
  assert.equal(bien.km, 3.5)
  const mal = await trazarRuta([{ lat: -17.5, lng: -66.1 }, { lat: -17.6, lng: -66.2 }], { buscar: async () => { throw new Error('sin red') } })
  assert.equal(mal.fuente, 'recta')
  assert.equal(mal.linea.length, 2)
  const r = await post('/rutas/trazar', { puntos: [{ lat: 'x' }] })
  assert.equal(r.status, 400)
})
