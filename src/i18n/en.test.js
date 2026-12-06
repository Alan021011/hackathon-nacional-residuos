import test from 'node:test'
import assert from 'node:assert/strict'
import EN from './en.js'
import { clavesDelCodigo, clavesDeDatos } from '../../scripts/claves-i18n.mjs'

const marcas = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

test('every text shown with t() has an English translation', () => {
  const faltan = [...new Set([...clavesDelCodigo(), ...clavesDeDatos()])].filter((k) => !(k in EN))
  assert.deepEqual(faltan, [])
})

test('translations keep the same {placeholders}', () => {
  const malas = Object.entries(EN).filter(([es, en]) => marcas(es) !== marcas(en)).map(([es]) => es)
  assert.deepEqual(malas, [])
})

test('no translation is empty', () => {
  assert.deepEqual(Object.entries(EN).filter(([, en]) => !en.trim()).map(([es]) => es), [])
})
