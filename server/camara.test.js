import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { crearRele } from './camara.js'

let servidor
let base

before(async () => {
  const app = express()
  app.use(crearRele({ espera: 150 }))
  await new Promise((listo) => { servidor = app.listen(0, '127.0.0.1', listo) })
  base = `http://127.0.0.1:${servidor.address().port}/api/camara`
})
after(() => servidor.close())

const subir = (sala, bytes, tipo = 'image/jpeg') =>
  fetch(`${base}/${sala}/cuadro`, { method: 'POST', headers: { 'Content-Type': tipo }, body: bytes })

test('el panel recibe el cuadro del celular y el celular recibe el resultado', async () => {
  assert.equal((await subir('prueba0001', new Uint8Array([1, 2, 3]))).status, 200)
  const r = await fetch(`${base}/prueba0001/cuadro?desde=0`)
  assert.equal(r.headers.get('x-cuadro'), '1')
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [1, 2, 3])

  await fetch(`${base}/prueba0001/resultado`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nivel: 'contaminado', texto: 'Botella' }),
  })
  const segundo = await (await subir('prueba0001', new Uint8Array([4]))).json()
  assert.deepEqual(segundo, { n: 2, resultado: { nivel: 'contaminado', texto: 'Botella' } })
})

test('espera el siguiente cuadro y responde 204 si no llega', async () => {
  await subir('prueba0002', new Uint8Array([1]))
  const pendiente = fetch(`${base}/prueba0002/cuadro?desde=1`)
  setTimeout(() => subir('prueba0002', new Uint8Array([9])), 30)
  assert.equal((await pendiente).headers.get('x-cuadro'), '2')
  assert.equal((await fetch(`${base}/prueba0002/cuadro?desde=2`)).status, 204)
})

test('no entrega como en vivo un cuadro viejo', async () => {
  let reloj = 0
  const app = express()
  app.use(crearRele({ espera: 50, ahora: () => reloj }))
  const otro = await new Promise((listo) => { const s = app.listen(0, '127.0.0.1', () => listo(s)) })
  const url = `http://127.0.0.1:${otro.address().port}/api/camara/prueba0004/cuadro`
  await fetch(url, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: new Uint8Array([1]) })
  assert.equal((await fetch(url)).status, 200)
  reloj = 6_000
  assert.equal((await fetch(url)).status, 204)
  otro.close()
})

test('descarta un cuadro que llega atrasado', async () => {
  const conMarca = (marca) => fetch(`${base}/prueba0005/cuadro`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', 'X-Marca': String(marca) },
    body: new Uint8Array([marca]),
  }).then((r) => r.json())
  assert.equal((await conMarca(20)).n, 1)
  assert.equal((await conMarca(10)).n, 1)
  assert.equal((await conMarca(30)).n, 2)
})

test('pasa la oferta del celular al panel y la respuesta de vuelta', async () => {
  const dejar = (tipo, cuerpo) => fetch(`${base}/prueba0006/senal/${tipo}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  const esperando = fetch(`${base}/prueba0006/senal/oferta?visto=`)
  setTimeout(() => dejar('oferta', { id: 'a1', sdp: 'v=0 oferta' }), 30)
  assert.deepEqual(await (await esperando).json(), { id: 'a1', sdp: 'v=0 oferta' })
  assert.equal((await fetch(`${base}/prueba0006/senal/oferta?visto=a1`)).status, 204)
  await dejar('respuesta', { id: 'a1', sdp: 'v=0 respuesta' })
  assert.equal((await (await fetch(`${base}/prueba0006/senal/respuesta`)).json()).sdp, 'v=0 respuesta')
  assert.equal((await dejar('oferta', { id: 'a2' })).status, 400)
  assert.equal((await dejar('otra', { id: 'a2', sdp: 'x' })).status, 404)
})

test('rechaza códigos y cuerpos inválidos', async () => {
  assert.equal((await subir('x', new Uint8Array([1]))).status, 400)
  assert.equal((await subir('prueba0003', 'hola', 'text/plain')).status, 400)
  assert.equal((await subir('prueba0003', new Uint8Array(500_000))).status, 413)
})
