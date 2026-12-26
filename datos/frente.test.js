import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import mazos from './frente.js'

const MINIMOS = { palabras: 50, mimica: 40, canciones: 30, sonidos: 25 }

test('están los cuatro mazos, con los mínimos en los cuatro niveles', () => {
  assert.deepEqual(Object.keys(mazos), Object.keys(MINIMOS))
  for (const [mazo, minimo] of Object.entries(MINIMOS)) {
    assert.deepEqual(Object.keys(mazos[mazo]), ['1', '2', '3', '4'])
    for (const [nivel, lista] of Object.entries(mazos[mazo])) assert.ok(lista.length >= minimo, `${mazo} ${nivel}: ${lista.length}`)
  }
})

test('en un mismo mazo no se repite nada, tampoco entre niveles', () => {
  for (const [mazo, niveles] of Object.entries(mazos)) {
    const vistas = new Set()
    for (const texto of Object.values(niveles).flat()) {
      const clave = normalizar(separarEmoji(texto).texto)
      assert.ok(!vistas.has(clave), `«${texto}» está dos veces en ${mazo}`)
      vistas.add(clave)
    }
  }
})

test('sin textos vacíos, que caben en la pantalla y con emoji solo en el nivel 1', () => {
  for (const [mazo, niveles] of Object.entries(mazos)) {
    for (const [nivel, lista] of Object.entries(niveles)) {
      for (const carta of lista) {
        const { emoji, texto } = separarEmoji(carta)
        assert.equal(Boolean(emoji), nivel === '1', `emoji de «${carta}» (${mazo} ${nivel})`)
        assert.ok(texto.trim().length >= 2 && texto === texto.trim(), `vacío o con espacios: «${carta}»`)
        assert.ok(texto.length <= (nivel === '1' ? 30 : 46), `demasiado largo: «${carta}»`)
      }
    }
  }
})
