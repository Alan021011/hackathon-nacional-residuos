import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAXIMO_REGISTROS, OLVIDAR_MS, agregar, seguir } from './registro.js'

const caja = (xmin, ymin, xmax, ymax) => ({ xmin, ymin, xmax, ymax })
const det = (id, c = caja(0.4, 0.4, 0.6, 0.6)) => ({ id, puntaje: 0.5, caja: c })

test('registra un objeto solo cuando se ve en dos análisis seguidos', () => {
  const a = seguir([], [det('pet')], 0)
  assert.equal(a.nuevos.length, 0)
  const b = seguir(a.activos, [det('pet')], 300)
  assert.deepEqual(b.nuevos.map((n) => n.id), ['pet'])
  assert.ok(b.nuevos[0].clave)
})

test('el mismo objeto quieto o en movimiento no se registra otra vez', () => {
  let s = seguir([], [det('pet')], 0)
  s = seguir(s.activos, [det('pet')], 300)
  s = seguir(s.activos, [det('pet', caja(0.45, 0.4, 0.65, 0.6))], 600)
  s = seguir(s.activos, [det('pet', caja(0.5, 0.42, 0.7, 0.62))], 900)
  assert.equal(s.nuevos.length, 0)
})

test('un segundo objeto igual en otro lugar sí es nuevo', () => {
  let s = seguir([], [det('pet')], 0)
  s = seguir(s.activos, [det('pet')], 300)
  const lejos = det('pet', caja(0.75, 0.75, 0.95, 0.95))
  s = seguir(s.activos, [det('pet'), lejos], 600)
  s = seguir(s.activos, [det('pet'), lejos], 900)
  assert.equal(s.nuevos.length, 1)
})

test('un objeto que sale y vuelve después del plazo cuenta como nuevo', () => {
  let s = seguir([], [det('pet')], 0)
  s = seguir(s.activos, [det('pet')], 300)
  s = seguir(s.activos, [], 1000) // parpadeo: sigue siendo el mismo
  s = seguir(s.activos, [det('pet')], 1300)
  assert.equal(s.nuevos.length, 0)
  const tarde = 1300 + OLVIDAR_MS + 100
  s = seguir(s.activos, [], tarde)
  s = seguir(s.activos, [det('pet')], tarde + 300)
  s = seguir(s.activos, [det('pet')], tarde + 600)
  assert.equal(s.nuevos.length, 1)
})

test('precisar botella como botella de plástico no crea otro registro', () => {
  let s = seguir([], [det('botella')], 0)
  s = seguir(s.activos, [det('botella')], 300)
  assert.equal(s.nuevos.length, 1)
  const clave = s.nuevos[0].clave
  s = seguir(s.activos, [det('pet')], 600)
  assert.equal(s.nuevos.length, 0)
  assert.deepEqual(s.cambiados.map((c) => [c.clave, c.id]), [[clave, 'pet']])
})

test('el registro guarda lo más reciente primero y tiene tope', () => {
  const entradas = Array.from({ length: MAXIMO_REGISTROS + 5 }, (_, i) => ({ clave: String(i) }))
  const lleno = agregar([], entradas)
  assert.equal(lleno.length, MAXIMO_REGISTROS)
  assert.equal(agregar(lleno, [{ clave: 'nueva' }])[0].clave, 'nueva')
})
