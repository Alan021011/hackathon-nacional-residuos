import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { abrirBase } from './db.js'
import { crearApp } from './app.js'
import { coordenadasDeTexto, coordenadasDeUrl, esEnlaceDeMaps, lugarDeOsm } from './mapas.js'

const LARGA = 'https://www.google.com/maps/place/CBA+Santa+Cruz/@-17.7845418,-63.18155,530m/data=!3m1!1e3!4m6!3m5!1s0x0:0x0!8m2!3d-17.7841253!4d-63.1780744'

test('lee el lugar marcado de un enlace largo de Google Maps, no el centro de la vista', () => {
  assert.deepEqual(coordenadasDeUrl(LARGA), { lat: -17.7841253, lng: -63.1780744 })
  assert.deepEqual(coordenadasDeUrl('https://www.google.com/maps/@-17.39,-66.15,15z'), { lat: -17.39, lng: -66.15 })
  assert.equal(coordenadasDeUrl('https://www.google.com/maps'), null)
})

test('acepta coordenadas escritas y solo sigue enlaces de Google Maps', () => {
  assert.deepEqual(coordenadasDeTexto('-17.784, -63.178'), { lat: -17.784, lng: -63.178 })
  assert.equal(coordenadasDeTexto('Av. Brasil'), null)
  assert.ok(esEnlaceDeMaps('https://maps.app.goo.gl/abc'))
  assert.ok(!esEnlaceDeMaps('https://ejemplo.com/maps'))
  assert.ok(!esEnlaceDeMaps('http://maps.app.goo.gl/abc'))
})

test('convierte puntos de OpenStreetMap en lugares del catálogo', () => {
  const l = lugarDeOsm({ type: 'node', id: 1, lat: -17.8, lon: -63.2, tags: { amenity: 'recycling', recycling_type: 'centre', 'recycling:electrical_appliances': 'yes', name: 'BOLREC' } })
  assert.equal(l.tipo, 'reciclaje')
  assert.deepEqual(l.recibe, ['electronicos'])
  assert.equal(lugarDeOsm({ type: 'node', id: 2, lat: 1, lon: 2, tags: { amenity: 'waste_disposal' } }).tipo, 'contenedor')
})

let servidor, base, db, eventos
before(async () => {
  db = abrirBase(':memory:')
  // Red falsa: el enlace corto redirige al largo, sin salir a internet.
  const buscar = async (url) => ({ headers: new Map([['location', LARGA]]), ok: true, json: async () => [] })
  ;({ app: servidor, eventos } = crearApp(db, { red: { buscar } }))
  servidor = servidor.listen(0)
  await new Promise((r) => servidor.once('listening', r))
  base = `http://localhost:${servidor.address().port}/api`
})
after(() => {
  eventos.cerrarTodos()
  servidor.close()
  db.cerrar()
})

test('ubicar resuelve un enlace corto siguiendo la redirección', async () => {
  const r = await (await fetch(`${base}/mapas/ubicar?q=${encodeURIComponent('https://maps.app.goo.gl/k4XN8oPunNXJgmba9')}`)).json()
  assert.equal(r.via, 'enlace')
  assert.deepEqual([r.resultados[0].lat, r.resultados[0].lng, r.resultados[0].nombre], [-17.7841253, -63.1780744, 'CBA Santa Cruz'])
})

test('ubicar rechaza consultas vacías', async () => {
  assert.equal((await fetch(`${base}/mapas/ubicar?q=`)).status, 400)
})

test('un vecino reporta un contenedor lleno: queda sin verificar y con la posición redondeada', async () => {
  const enviar = (c) => fetch(`${base}/reportes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
  const r = await enviar({ id: 'rep1', tipo: 'contenedor-lleno', lat: -17.784123456, lng: -63.178074, nota: 'Desborda' })
  assert.equal(r.status, 201)
  const lista = (await (await fetch(`${base}/reportes`)).json()).reportes
  assert.equal(lista.length, 1)
  assert.deepEqual([lista[0].lat, lista[0].estado], [-17.7841, 'sin-verificar'])
  assert.equal((await enviar({ id: 'rep1', tipo: 'contenedor-lleno', lat: -17.78, lng: -63.17 })).status, 200)
  assert.equal((await enviar({ id: 'rep2', tipo: 'basural', lat: 40.4, lng: -3.7 })).status, 400)
})
