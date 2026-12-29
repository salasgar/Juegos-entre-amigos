import assert from 'node:assert/strict'
import { test } from 'node:test'
import { separarEmoji } from '../js/nucleo/texto.js'
import temas from './parejas.js'

test('cada tema tiene dibujos de sobra para el tablero más grande y ninguno repetido', () => {
  for (const [tema, dibujos] of Object.entries(temas)) {
    assert.ok(dibujos.length >= 15, `${tema}: ${dibujos.length}`)
    assert.equal(new Set(dibujos).size, dibujos.length, tema)
    for (const d of dibujos) assert.equal(separarEmoji(d).texto, '', `«${d}» no es un emoji suelto`)
  }
})
