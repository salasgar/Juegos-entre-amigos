import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import cosas from './buscar.js'

test('hay de sobra en cada sitio y nivel, sin repetir y con emoji solo en el nivel 1', () => {
  for (const [sitio, minimo] of [['casa', 30], ['parque', 20]]) {
    const vistas = new Set()
    for (const nivel of [1, 2, 3]) {
      assert.ok(cosas[sitio][nivel].length >= minimo, `${sitio} ${nivel}: ${cosas[sitio][nivel].length}`)
      for (const c of cosas[sitio][nivel]) {
        const { emoji, texto } = separarEmoji(c)
        assert.equal(Boolean(emoji), nivel === 1, c)
        assert.match(texto, /^[A-ZÁÉÍÓÚ].*[^\s.]$/, c)
        assert.ok(texto.length <= 52, `larga: «${c}»`)
        assert.ok(!vistas.has(normalizar(c)), `repetida: «${c}»`)
        vistas.add(normalizar(c))
      }
    }
  }
})

test('nada peligroso', () => {
  assert.doesNotMatch(JSON.stringify(cosas), /cuchillo|tijera|cerilla|mechero|medicina|lejía|enchufe|aguja/i)
})
