import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import condiciones from './cinco-segundos.js'

test('hay 80 condiciones o más por nivel', () => {
  assert.deepEqual(Object.keys(condiciones), ['1', '2', '3', '4'])
  for (const n of [1, 2, 3, 4]) assert.ok(condiciones[n].length >= 80, `nivel ${n}: ${condiciones[n].length}`)
})

test('no se repite ninguna, tampoco entre niveles', () => {
  const vistas = new Map()
  for (const [nivel, lista] of Object.entries(condiciones)) {
    for (const c of lista) {
      const clave = normalizar(c)
      assert.ok(!vistas.has(clave), `«${c}» (nivel ${nivel}) ya está en el nivel ${vistas.get(clave)}`)
      vistas.set(clave, nivel)
    }
  }
})

test('completan bien la frase «Di tres …» y caben en la pantalla', () => {
  for (const [nivel, lista] of Object.entries(condiciones)) {
    for (const c of lista) {
      const { emoji, texto } = separarEmoji(c)
      assert.equal(Boolean(emoji), nivel === '1', `solo el nivel 1 lleva emoji: «${c}»`)
      assert.match(texto, /^[a-záéíóúñ]/, `empieza en minúscula: «${c}»`)
      assert.match(texto, /[^\s.,]$/, `sin punto ni espacios al final: «${c}»`)
      assert.match(texto.split(' ')[0], /s,?$/, `empieza por un plural: «${c}»`)
      assert.ok(texto.length <= (nivel === '1' ? 48 : 64), `demasiado larga (${texto.length}): «${c}»`)
    }
  }
})
