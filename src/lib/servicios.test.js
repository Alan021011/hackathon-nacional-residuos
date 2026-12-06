import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cercanos, metros, servicioEn, unir } from './servicios.js'

const CBA_SCZ = { lat: -17.7841253, lng: -63.1780744 }

test('el CBA de Santa Cruz cae en el Casco Viejo, con horario provisional y su fuente', () => {
  const s = servicioEn(CBA_SCZ)
  assert.equal(s.municipio, 'Santa Cruz de la Sierra')
  assert.match(s.zona, /Casco Viejo/)
  assert.equal(s.verificacion, 'provisional')
  assert.equal(s.fecha, '2026-07-09')
  assert.deepEqual(s.opciones, [{ dias: 'Lunes a domingo', ventana: 'Turno nocturno' }])
})

test('entre el 2.º y el 4.º anillo muestra las dos opciones según el distrito', () => {
  const s = servicioEn({ lat: -17.7833, lng: -63.1821 + 0.03 }) // ~3,2 km al este
  assert.equal(s.opciones.length, 2)
  assert.match(s.estimado, /distrito/)
})

test('fuera de las ciudades con datos dice "sin datos" en vez de inventar', () => {
  const s = servicioEn({ lat: -16.5, lng: -68.15 }) // La Paz
  assert.equal(s.verificacion, 'sin-datos')
  assert.deepEqual(s.opciones, [])
})

test('Cochabamba usa el calendario de ejemplo y lo marca como ejemplo', () => {
  const zonas = [{ municipio: 'Cercado', nombre: 'Zona Centro', lat: -17.3935, lng: -66.157, dias: 'Martes y Viernes' }]
  const s = servicioEn({ lat: -17.39, lng: -66.156 }, { zonasCbba: zonas })
  assert.equal(s.verificacion, 'ejemplo')
  assert.equal(s.opciones[0].dias, 'Martes y Viernes')
})

test('ordena los cercanos por distancia, filtra por material y deja fuera lo que no tiene coordenadas', () => {
  const lugares = [
    { id: 'lejos', tipo: 'reciclaje', lat: -17.80, lng: -63.18, recibe: ['papel'] },
    { id: 'cerca', tipo: 'reciclaje', lat: -17.785, lng: -63.178, recibe: ['papel'] },
    { id: 'otro', tipo: 'reciclaje', lat: -17.784, lng: -63.178, recibe: ['vidrio'] },
    { id: 'sin', tipo: 'reciclaje', lat: null, lng: null, recibe: ['papel'] },
  ]
  assert.deepEqual(cercanos(CBA_SCZ, lugares, { material: 'papel' }).map((l) => l.id), ['cerca', 'lejos'])
  assert.ok(Math.abs(metros({ lat: 0, lng: 0 }, { lat: 0.01, lng: 0 }) - 1112) < 2)
})

test('al unir fuentes no repite el mismo punto', () => {
  const a = { id: 'a', tipo: 'contenedor', lat: -17.78, lng: -63.17 }
  const b = { id: 'b', tipo: 'contenedor', lat: -17.78001, lng: -63.17001 }
  assert.deepEqual(unir([a], [b, a]).map((x) => x.id), ['a'])
})
