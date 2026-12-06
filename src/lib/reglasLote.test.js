import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOTES, OBJETOS, lotePorId } from '../data/detectables.js'
import { aviso, combinar, estadoDe, sinRepetidos, sostener, veredicto } from './reglasLote.js'

const caja = (xmin, ymin, xmax, ymax) => ({ xmin, ymin, xmax, ymax })
const det = (id, puntaje, c = caja(0, 0, 0.2, 0.2)) => ({ id, puntaje, caja: c })

test('los lotes solo aceptan objetos conocidos y nunca peligrosos', () => {
  for (const lote of LOTES) {
    for (const id of lote.acepta) assert.equal(OBJETOS.find((o) => o.id === id)?.peligroso, undefined)
  }
})

test('quita recuadros repetidos y puntajes muy bajos', () => {
  const salida = sinRepetidos([
    det('vidrio', 0.2),
    det('pet', 0.4),
    det('lata', 0.05, caja(0.5, 0.5, 0.7, 0.7)),
    det('carton', 0.3, caja(0.6, 0.6, 0.9, 0.9)),
  ])
  assert.deepEqual(salida.map((d) => d.id), ['pet', 'carton'])
})

test('quita repetidos anidados y el recuadro de toda la foto', () => {
  const salida = sinRepetidos([
    det('electronico', 0.3, caja(0, 0, 1, 0.97)),
    det('bolsa', 0.4, caja(0.1, 0.1, 0.6, 0.6)),
    det('bolsa', 0.3, caja(0.2, 0.2, 0.35, 0.35)),
    det('pet', 0.3, caja(0.7, 0.7, 0.9, 0.9)),
  ])
  assert.deepEqual(salida.map((d) => d.id), ['bolsa', 'pet'])
  assert.equal(sinRepetidos([det('pet', 0.3, caja(0, 0, 1, 1))]).length, 1)
})

test('clasifica según el lote', () => {
  const organico = lotePorId('organico')
  assert.equal(estadoDe(det('organico', 0.5), organico), 'permitido')
  assert.equal(estadoDe(det('pet', 0.5), organico), 'no-permitido')
  assert.equal(estadoDe(det('pet', 0.12), organico), 'dudoso')
  assert.equal(estadoDe(det('pila', 0.12), organico), 'peligroso')
  assert.equal(estadoDe({ ...det('pet', 0.12), revisada: true }, organico), 'no-permitido')
})

test('advierte qué es lo que no puede pasar', () => {
  const organico = lotePorId('organico')
  const botella = aviso([det('pet', 0.6)], organico)
  assert.match(botella.titulo, /NO PUEDE PASAR/)
  assert.match(botella.detalle, /Botella de plástico\. No es orgánico/)
  assert.match(aviso([det('organico', 0.6)], organico).titulo, /✅ PUEDE PASAR/)
  assert.match(aviso([], organico).detalle, /no significa que pueda pasar/)
})

test('la advertencia no desaparece enseguida', () => {
  const grave = sostener(null, { nivel: 'contaminado' }, 0)
  assert.equal(sostener(grave, { nivel: 'vacio' }, 500).nivel, 'contaminado')
  assert.equal(sostener(grave, { nivel: 'vacio' }, 2500).nivel, 'vacio')
  assert.equal(sostener(grave, { nivel: 'peligro' }, 100).nivel, 'peligro')
})

test('el repaso detallado suma objetos y precisa el tipo de botella', () => {
  const rapidas = [det('botella', 0.7)]
  const detalladas = [det('pet', 0.3), det('organico', 0.3, caja(0.5, 0.5, 0.8, 0.8))]
  assert.deepEqual(combinar(rapidas, detalladas).map((d) => [d.id, d.puntaje]), [['pet', 0.7], ['organico', 0.3]])
  assert.deepEqual(combinar(rapidas, []), rapidas)
})

test('el veredicto prioriza lo más grave', () => {
  const lote = lotePorId('secos')
  assert.equal(veredicto([], lote).nivel, 'vacio')
  assert.equal(veredicto([det('pet', 0.5)], lote).nivel, 'sin-alertas')
  assert.equal(veredicto([det('pet', 0.12)], lote).nivel, 'revisar')
  assert.equal(veredicto([det('pet', 0.5), det('bolsa', 0.5)], lote).nivel, 'contaminado')
  assert.equal(veredicto([det('bolsa', 0.5), det('jeringa', 0.15)], lote).nivel, 'peligro')
})
