import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aCsv, etiquetaDeArchivo, metricas, resumen } from './evaluarContaminacion.js'

test('la etiqueta sale del inicio del nombre del archivo', () => {
  assert.equal(etiquetaDeArchivo('limpio_01.jpg'), 'limpio')
  assert.equal(etiquetaDeArchivo('Contaminado-7.PNG'), 'contaminado')
  assert.equal(etiquetaDeArchivo('foto.jpg'), null)
  assert.equal(etiquetaDeArchivo('limpios.jpg'), null)
})

const filas = [
  { real: 'limpio', ia: 'limpio', regla: 'limpio' },
  { real: 'limpio', ia: 'contaminado', regla: 'limpio' },
  { real: 'limpio', ia: 'dudoso', regla: 'contaminado' },
  { real: 'contaminado', ia: 'contaminado', regla: 'limpio' },
  { real: 'contaminado', ia: 'contaminado', regla: 'contaminado' },
  { real: 'contaminado', ia: 'dudoso', regla: 'limpio' },
]

test('métricas de la IA: el dudoso no es acierto ni error y se cuenta aparte', () => {
  const m = metricas(filas, 'ia')
  assert.equal(m.total, 6)
  assert.equal(m.aciertos, 3)
  assert.equal(m.dudosos, 2)
  assert.equal(m.exactitud, 3 / 6)
  assert.equal(m.exactitudAlDecidir, 3 / 4)
  assert.equal(m.detectaContaminado, 2 / 3)
  assert.equal(m.aciertaAlMarcar, 2 / 3)
  assert.equal(m.falsasAlarmas, 1)
  assert.deepEqual(m.matriz.contaminado, { limpio: 0, contaminado: 2, dudoso: 1 })
})

test('métricas de la regla sin IA sobre las mismas fotos', () => {
  const m = metricas(filas, 'regla')
  assert.equal(m.aciertos, 3)
  assert.equal(m.dudosos, 0)
  assert.equal(m.detectaContaminado, 1 / 3)
  assert.equal(m.falsasAlarmas, 1)
})

test('sin fotos no divide por cero', () => {
  const r = resumen([])
  assert.equal(r.ia.exactitud, null)
  assert.equal(r.msPromedio, null)
})

test('el CSV escapa comas y comillas del nombre', () => {
  const csv = aCsv([{ archivo: 'limpio, "a".jpg', real: 'limpio', ia: 'limpio', confianza: 0.8123, regla: 'limpio', ms: 120 }])
  assert.equal(csv.split('\n')[1], '"limpio, ""a"".jpg",limpio,limpio,0.812,limpio,120')
})
