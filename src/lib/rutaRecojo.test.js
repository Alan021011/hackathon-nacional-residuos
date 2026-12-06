import { test } from 'node:test'
import assert from 'node:assert/strict'
import { km, planificar } from './rutaRecojo.js'

const centro = { lat: -17.4185, lng: -66.1385 }
const p = (id, lat, lng, peso = 8, nivel = 0.8) => ({ id, lat, lng, peso, nivel })

test('la distancia usa línea recta por el factor de calles', () => {
  // 0.01° de latitud son ~1.11 km en línea recta.
  assert.ok(Math.abs(km({ lat: 0, lng: 0 }, { lat: 0.01, lng: 0 }) - 1.112 * 1.3) < 0.01)
})

test('agrupar en una ruta recorre menos que ir y volver por cada contenedor', () => {
  const r = planificar(centro, [p('A', -17.3895, -66.1568), p('B', -17.3752, -66.1531), p('C', -17.4031, -66.1555)])
  assert.equal(r.paradas.length, 3)
  assert.ok(r.km < r.kmUnoPorUno)
  assert.equal(r.kgEstimados, 24)
})

test('si no entra todo en el camión, van primero los más llenos', () => {
  const r = planificar(centro, [p('poco', -17.40, -66.15, 300, 0.8), p('lleno', -17.39, -66.15, 300, 1.2)], 400)
  assert.deepEqual(r.paradas.map((x) => x.id), ['lleno'])
  assert.deepEqual(r.esperan.map((x) => x.id), ['poco'])
})

test('sin paradas no hay ruta', () => {
  assert.equal(planificar(centro, []).km, 0)
})
