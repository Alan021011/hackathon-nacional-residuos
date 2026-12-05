import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'

let servidor, base, db, eventos

before(async () => {
  db = abrirBase(':memory:')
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

const enviar = (ruta, metodo, cuerpo) =>
  fetch(`${base}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })

const pedido = (id) => ({
  id, recolectorId: 'r-1', recolector: 'Acopio Valle', material: 'pet', kg: 5, zona: 'Sacaba',
  ia: { sugerida: 'pet', confianza: 0.82 },
})

test('crea una solicitud pendiente y la devuelve en el estado', async () => {
  const r = await enviar('/solicitudes', 'POST', pedido('a1'))
  assert.equal(r.status, 201)
  const s = await r.json()
  assert.equal(s.estado, 'pendiente')
  assert.deepEqual(s.ia, { sugerida: 'pet', confianza: 0.82 })
  const estado = await (await fetch(`${base}/estado`)).json()
  assert.equal(estado.solicitudes.length, 1)
})

test('un reintento con el mismo id no duplica el pedido', async () => {
  const r = await enviar('/solicitudes', 'POST', pedido('a1'))
  assert.equal(r.status, 200)
  const estado = await (await fetch(`${base}/estado`)).json()
  assert.equal(estado.solicitudes.filter((s) => s.id === 'a1').length, 1)
})

test('rechaza datos inválidos', async () => {
  const r = await enviar('/solicitudes', 'POST', { ...pedido('a2'), kg: -3, material: 'uranio' })
  assert.equal(r.status, 400)
  const { errores } = await r.json()
  assert.equal(errores.length, 2)
})

test('rechaza JSON mal formado', async () => {
  const r = await fetch(`${base}/solicitudes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{malo' })
  assert.equal(r.status, 400)
})

test('dos recolectores no pueden responder el mismo pedido', async () => {
  await enviar('/solicitudes', 'POST', pedido('a3'))
  const primero = await enviar('/solicitudes/a3', 'PATCH', { estado: 'aceptada' })
  assert.equal(primero.status, 200)
  const repetido = await enviar('/solicitudes/a3', 'PATCH', { estado: 'aceptada' })
  assert.equal(repetido.status, 200, 'el reintento del mismo estado no es error')
  const segundo = await enviar('/solicitudes/a3', 'PATCH', { estado: 'rechazada' })
  assert.equal(segundo.status, 409)
  assert.equal((await segundo.json()).solicitud.estado, 'aceptada')
})

test('responder un pedido que no existe da 404', async () => {
  const r = await enviar('/solicitudes/nada', 'PATCH', { estado: 'aceptada' })
  assert.equal(r.status, 404)
})

test('publica un punto solo con precios válidos y dentro de Bolivia', async () => {
  const punto = { id: 'p1', nombre: 'Acopio Sur', departamento: 'Cochabamba', transporte: true, lat: -17.4, lng: -66.15 }
  assert.equal((await enviar('/puntos', 'POST', { ...punto, precios: {} })).status, 400)
  assert.equal((await enviar('/puntos', 'POST', { ...punto, lat: 40, precios: { pet: 2 } })).status, 400)
  const r = await enviar('/puntos', 'POST', { ...punto, precios: { pet: 2, oro: 900 } })
  assert.equal(r.status, 201)
  assert.deepEqual((await r.json()).precios, { pet: 2 })
})

test('guarda la revisión humana de la IA', async () => {
  const r = await enviar('/revisiones', 'POST', { id: 'v1', sugerida: 'vidrio', confianza: 0.4, confirmada: 'pet' })
  assert.equal(r.status, 201)
  const estado = await (await fetch(`${base}/estado`)).json()
  assert.equal(estado.revisiones[0].confirmada, 'pet')
})

test('avisa en vivo a los celulares conectados', async () => {
  const control = new AbortController()
  const r = await fetch(`${base}/eventos`, { signal: control.signal })
  const lector = r.body.getReader()
  await lector.read() // mensaje inicial de reintento
  await enviar('/solicitudes', 'POST', pedido('a4'))
  let texto = ''
  while (!texto.includes('"id":"a4"')) texto += new TextDecoder().decode((await lector.read()).value)
  assert.match(texto, /event: solicitud/)
  control.abort()
})
