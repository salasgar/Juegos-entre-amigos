import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import dilemas from './prefieres.js'

test('30 dilemas o más por nivel, sin repetir, con un emoji por opción y que quepan', () => {
  const vistos = new Set()
  for (const nivel of [1, 2, 3, 4]) {
    assert.ok(dilemas[nivel].length >= 30, `nivel ${nivel}: ${dilemas[nivel].length}`)
    for (const d of dilemas[nivel]) {
      assert.equal(d.length, 2)
      const clave = d.map(normalizar).sort().join('|')
      assert.ok(!vistos.has(clave), clave)
      vistos.add(clave)
      for (const o of d) {
        const { emoji, texto } = separarEmoji(o)
        assert.ok(emoji, `sin emoji: «${o}»`)
        assert.match(texto, /^[A-ZÁÉÍÓÚÑ].*[^\s.]$/, o)
        assert.ok(texto.length <= (nivel === 1 ? 26 : 42), `larga: «${o}»`)
      }
      assert.notEqual(separarEmoji(d[0]).emoji, separarEmoji(d[1]).emoji)
    }
  }
})
