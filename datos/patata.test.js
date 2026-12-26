import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import retos from './patata.js'

test('hay 40 retos o más en el nivel 1 y 60 o más en los demás', () => {
  assert.deepEqual(Object.keys(retos), ['1', '2', '3', '4'])
  for (const [n, minimo] of [[1, 40], [2, 60], [3, 60], [4, 60]]) assert.ok(retos[n].length >= minimo, `nivel ${n}: ${retos[n].length}`)
})

test('no se repite ninguno, tampoco entre niveles', () => {
  const vistos = new Map()
  for (const [nivel, lista] of Object.entries(retos)) {
    for (const r of lista) {
      const clave = normalizar(separarEmoji(r).texto)
      assert.ok(!vistos.has(clave), `«${r}» (nivel ${nivel}) ya está en el nivel ${vistos.get(clave)}`)
      vistos.set(clave, nivel)
    }
  }
})

test('son órdenes cortas, sin punto final, y solo el nivel 1 lleva emoji', () => {
  for (const [nivel, lista] of Object.entries(retos)) {
    for (const r of lista) {
      const { emoji, texto } = separarEmoji(r)
      assert.equal(Boolean(emoji), nivel === '1', `emoji: «${r}»`)
      assert.match(texto, /^[A-ZÁÉÍÓÚÑ]/, `empieza en mayúscula: «${r}»`)
      assert.match(texto, /[^\s.,]$/, `sin punto ni espacios al final: «${r}»`)
      if (nivel === '1') assert.match(texto, /^Di /)
      assert.ok(texto.length <= (nivel === '1' ? 40 : 60), `demasiado largo (${texto.length}): «${r}»`)
    }
  }
})
