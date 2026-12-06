import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodificar } from './decodificar.js'

test('puntúa con sigmoide, filtra por umbral y pasa las cajas a esquinas', () => {
  const logits = [-6, 2, -6, -6, -5, -4]
  const cajas = [0.5, 0.5, 0.2, 0.4, 0.1, 0.1, 0.1, 0.1]
  const salida = decodificar(logits, cajas, 3, 0.4)
  assert.equal(salida.length, 1)
  assert.equal(salida[0].clase, 1)
  assert.ok(Math.abs(salida[0].puntaje - 0.8808) < 0.001)
  assert.deepEqual(
    Object.values(salida[0].caja).map((v) => Number(v.toFixed(2))),
    [0.4, 0.3, 0.6, 0.7],
  )
})
