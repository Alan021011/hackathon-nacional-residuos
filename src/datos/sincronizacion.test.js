import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VACIO, aplicar, conCola, nuevoId, peticion, resolver } from './sincronizacion.js'

const pedido = { id: 's-1', recolectorId: 'r-1', recolector: 'Acopio', material: 'pet', kg: 3, zona: 'Sacaba' }

test('un pedido sin enviar se ve al instante como pendiente', () => {
  const estado = conCola(VACIO, [{ tipo: 'solicitud', datos: pedido }])
  assert.equal(estado.solicitudes[0].estado, 'pendiente')
})

test('aplicar la misma operación dos veces no duplica', () => {
  const op = { tipo: 'solicitud', datos: pedido }
  assert.equal(conCola(VACIO, [op, op]).solicitudes.length, 1)
})

test('responder solo cambia un pedido pendiente', () => {
  const base = conCola(VACIO, [{ tipo: 'solicitud', datos: pedido }])
  const aceptado = aplicar(base, { tipo: 'responder', datos: { id: 's-1', estado: 'aceptada' } })
  const despues = aplicar(aceptado, { tipo: 'responder', datos: { id: 's-1', estado: 'rechazada' } })
  assert.equal(despues.solicitudes[0].estado, 'aceptada')
})

test('arma la petición correcta para cada operación', () => {
  assert.deepEqual(peticion({ tipo: 'responder', datos: { id: 's 1', estado: 'aceptada' } }), [
    'PATCH', '/api/solicitudes/s%201', { estado: 'aceptada' },
  ])
  assert.equal(peticion({ tipo: 'punto', datos: {} })[1], '/api/puntos')
})

test('un error del servidor se reintenta; un conflicto se descarta con aviso', () => {
  assert.deepEqual(resolver(201), { quitar: true })
  assert.deepEqual(resolver(503), { quitar: false })
  assert.equal(resolver(409, { error: 'La solicitud ya fue aceptada.' }).aviso, 'La solicitud ya fue aceptada.')
  assert.equal(resolver(400, null).quitar, true)
})

test('los ids sirven aunque no haya randomUUID (http en la red local)', () => {
  const original = globalThis.crypto.randomUUID
  globalThis.crypto.randomUUID = undefined
  try {
    const id = nuevoId('s')
    assert.match(id, /^s-[a-z0-9]+$/)
    assert.notEqual(id, nuevoId('s'))
  } finally {
    globalThis.crypto.randomUUID = original
  }
})
