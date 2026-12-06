import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diasTexto, estadoRuta, hora, llegada, prepararRuta } from './camiones.js'

// Ruta recta de oeste a este, ~2 km, los lunes de 08:00 a 10:00.
const ruta = prepararRuta({ id: 'T', dias: [1], inicio: '08:00', fin: '10:00', linea: [[-63.20, -17.78], [-63.19, -17.78], [-63.18, -17.78]] })
const lunes = (h, m = 0) => new Date(2026, 11, 7, h, m) // 7 de diciembre de 2026 es lunes
const mitad = { lat: -17.78, lng: -63.19 }

test('dentro de su horario el camión avanza; fuera, no aparece', () => {
  const e = estadoRuta(ruta, lunes(9))
  assert.equal(e.activa, true)
  assert.ok(Math.abs(e.avance - 0.5) < 1e-9)
  assert.ok(Math.abs(e.lngLat[0] - -63.19) < 1e-6)
  assert.equal(estadoRuta(ruta, lunes(11)).activa, false)
  assert.equal(estadoRuta(ruta, new Date(2026, 11, 8, 9)).activa, false) // martes
})

test('calcula cuándo pasa por un punto de la ruta', () => {
  assert.deepEqual(pick(llegada(ruta, mitad, lunes(7))), { tipo: 'hoy', hora: '09:00', enMin: 120 })
  assert.deepEqual(pick(llegada(ruta, mitad, lunes(8, 30))), { tipo: 'en-camino', hora: '09:00', enMin: 30 })
  assert.equal(llegada(ruta, mitad, lunes(9, 30)).tipo, 'ya-paso')
  assert.equal(llegada(ruta, mitad, lunes(12)).dia, 'el lunes')
  assert.equal(llegada(ruta, mitad, new Date(2026, 11, 6, 12)).dia, 'mañana') // domingo
  assert.equal(llegada(ruta, { lat: -17.70, lng: -63.19 }, lunes(9)), null) // lejos de la ruta
})

test('textos de días y horas', () => {
  assert.equal(diasTexto([1, 3, 5]), 'Lunes, miércoles y viernes')
  assert.equal(diasTexto([1, 2, 3, 4, 5, 6]), 'Lunes a sábado')
  assert.equal(diasTexto([0, 1, 2, 3, 4, 5, 6]), 'Todos los días')
  assert.equal(diasTexto([1, 3, 5], true), 'Monday, Wednesday and Friday')
  assert.equal(diasTexto([1, 2, 3, 4, 5, 6], true), 'Monday to Saturday')
  assert.equal(hora(19 * 60 + 5.4), '19:05')
})

function pick(l) {
  return { tipo: l.tipo, hora: l.hora, enMin: l.enMin }
}
