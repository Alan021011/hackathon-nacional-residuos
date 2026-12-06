import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'
import { CONTENEDORES_DEMO, debeAlertar, estado } from './contenedores.js'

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
