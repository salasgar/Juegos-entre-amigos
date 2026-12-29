import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import escalas from './onda.js'

test('escalas de sobra por nivel, sin repetir, con dos extremos distintos y cortos', () => {
  const vistas = new Set()
  for (const nivel of [1, 2, 3, 4]) {
    assert.ok(escalas[nivel].length >= 24, `nivel ${nivel}: ${escalas[nivel].length}`)
    for (const e of escalas[nivel]) {
      assert.equal(e.length, 2)
      const clave = e.map(normalizar).sort().join('|')
      assert.ok(!vistas.has(clave), clave)
      vistas.add(clave)
      assert.notEqual(normalizar(e[0]), normalizar(e[1]))
      for (const x of e) {
        const { emoji, texto } = separarEmoji(x)
        assert.equal(Boolean(emoji), nivel === 1, x)
        assert.match(texto, /^[A-ZÁÉÍÓÚÑ].*[^\s.]$/, x)
        assert.ok(texto.length <= 36, `largo: «${x}»`)
      }
    }
  }
})
