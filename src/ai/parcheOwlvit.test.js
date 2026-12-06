import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corregirOwlvit } from './parcheOwlvit.js'

const bytes = (...partes) => Uint8Array.from(partes.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : p)))

test('pasa a precisión simple sin cambiar el tamaño, una sola vez', () => {
  const modelo = bytes(
    '/class_head/Cast"\x04Cast*\x09\x0a\x02to\x18', [11, 0xa0],
    '/class_head/Constant_11"\x08Constant*\x18\x0a\x05value*\x0c', [0x10, 11, 0x4a, 8, 0, 0, 0, 0, 0x80, 0x84, 0x2e, 0xc1, 0xa0],
    '/class_head/Where_output_0', [0x12, 4, 0x0a, 2, 0x08, 11],
    '/class_head/Cast_output_0', [0x12, 0x1a, 0x2f, 0x62],
  )
  const largo = modelo.length
  assert.equal(corregirOwlvit(modelo), 3)
  assert.equal(modelo.length, largo)
  const nuevaConstante = Buffer.from(modelo).indexOf(Buffer.from([0x10, 1, 0x4a, 4]))
  assert.equal(Buffer.from(modelo).readFloatLE(nuevaConstante + 4), -1000000)
  assert.equal(corregirOwlvit(modelo), 0)
})
