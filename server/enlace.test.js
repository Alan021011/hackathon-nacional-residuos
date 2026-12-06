import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enlacePublico } from './enlace.js'

test('usa el enlace https de la variable URL_PUBLICA y le quita la barra final', async () => {
  process.env.URL_PUBLICA = 'https://mi-tunel.trycloudflare.com/'
  assert.equal(await enlacePublico(), 'https://mi-tunel.trycloudflare.com')
})

test('ignora una URL_PUBLICA que no sea un enlace https limpio', async () => {
  for (const malo of ['http://mi-tunel.com', 'javascript:alert(1)', 'https://a.com/ruta?x=1', 'texto suelto']) {
    process.env.URL_PUBLICA = malo
    assert.notEqual(await enlacePublico(), malo)
  }
})
