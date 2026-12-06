import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duracion, enMomento, prepararRecorrido } from './animarRuta.js'

// Línea recta hacia el norte con una parada a la mitad.
const linea = [[0, 0], [0.01, 0], [0.02, 0]]
const r = prepararRecorrido(linea, [{ lat: 0.0101, lng: 0.0001 }])
const op = { viajeMs: 1000, pausaMs: 500 }

test('la parada se ubica en el punto más cercano de la línea', () => {
  assert.equal(r.marcas.length, 1)
  assert.ok(Math.abs(r.marcas[0] - r.total / 2) < 1)
})

test('el camión avanza, se detiene en la parada y termina', () => {
  const inicio = enMomento(r, 0, op)
  assert.equal(inicio.atendidas, 0)
  assert.equal(Math.round(inicio.rumbo), 0)
  const parada = enMomento(r, 700, op)
  assert.equal(parada.parado, true)
  assert.equal(parada.atendidas, 1)
  assert.ok(Math.abs(parada.lat - 0.01) < 1e-6)
  const fin = enMomento(r, duracion(r, op), op)
  assert.equal(fin.fin, true)
  assert.ok(Math.abs(fin.lat - 0.02) < 1e-9)
})
