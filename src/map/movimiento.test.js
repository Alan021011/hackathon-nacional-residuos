import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diferencia, interpolarAvance, metros, puntoYRumbo, rumbo, suavizar } from './movimiento.js'

const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≈ ${b}`)

test('el rumbo sigue la brújula: norte 0, este 90°, sur 180°, oeste -90°', () => {
  const o = [-66.15, -17.39]
  cerca(rumbo(o, [o[0], o[1] + 0.01]), 0)
  cerca(rumbo(o, [o[0] + 0.01, o[1]]), Math.PI / 2)
  cerca(Math.abs(rumbo(o, [o[0], o[1] - 0.01])), Math.PI)
  cerca(rumbo(o, [o[0] - 0.01, o[1]]), -Math.PI / 2)
})

test('gira por el lado corto', () => {
  const g = Math.PI / 180
  cerca(diferencia(350 * g, 10 * g), 20 * g)
  cerca(diferencia(10 * g, 350 * g), -20 * g)
  cerca(diferencia(0, Math.PI), Math.PI)
})

test('el suavizado no depende de los cuadros por segundo', () => {
  let a = 0
  for (let i = 0; i < 60; i++) a = suavizar(a, 1, 5, 1 / 60)
  let b = 0
  for (let i = 0; i < 30; i++) b = suavizar(b, 1, 5, 1 / 30)
  cerca(a, b, 1e-9)
})

test('interpola el avance entre dos actualizaciones y salta al reiniciar la vuelta', () => {
  cerca(interpolarAvance({ desde: 0.2, hasta: 0.3, inicio: 0, duracion: 250 }, 125), 0.25)
  cerca(interpolarAvance({ desde: 0.2, hasta: 0.3, inicio: 0, duracion: 250 }, 999), 0.3)
  cerca(interpolarAvance({ desde: 0.98, hasta: 0.01, inicio: 0, duracion: 250 }, 10), 0.01)
})

test('en una calle en forma de L, el camión gira 90° a la derecha', () => {
  // Va al norte 200 m y luego dobla al este 200 m.
  const a = [-66.15, -17.39]
  const b = [a[0], a[1] + 200 / 111320]
  const c = [b[0] + 200 / 111320 / Math.cos((b[1] * Math.PI) / 180), b[1]]
  const total = Math.hypot(0, b[1] - a[1]) + (c[0] - b[0]) * Math.cos((b[1] * Math.PI) / 180)
  const ruta = { linea: [a, b, c], cortes: [0, b[1] - a[1], total], total }
  cerca(puntoYRumbo(ruta, 0.2).rumbo, 0, 1e-3)
  cerca(puntoYRumbo(ruta, 0.8).rumbo, Math.PI / 2, 1e-3)
  cerca(metros(a, b), 200, 0.5)
})
