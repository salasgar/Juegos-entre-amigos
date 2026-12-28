import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../../js/nucleo/texto.js'
import banco from './naturaleza.js'

test('al menos 55 preguntas por nivel y 18 de cada dificultad', () => {
  for (const nivel of [1, 2, 3, 4]) {
    assert.ok(banco[nivel].length >= 55, `nivel ${nivel}: ${banco[nivel].length}`)
    for (const d of [1, 2, 3]) {
      const n = banco[nivel].filter((q) => q.d === d).length
      assert.ok(n >= 18, `nivel ${nivel}, dificultad ${d}: ${n}`)
    }
  }
})

test('enunciados y opciones caben en un móvil; las opciones son distintas', () => {
  for (const q of Object.values(banco).flat()) {
    assert.ok(q.p.length <= 110, `enunciado largo: ${q.p}`)
    for (const o of q.o) assert.ok(o.length <= 32, `opción larga: ${o}`)
    assert.equal(new Set(q.o.map(normalizar)).size, 4, q.p)
  }
})

test('en el nivel 1, cada opción empieza por un emoji', () => {
  for (const q of banco[1]) for (const o of q.o) assert.ok(separarEmoji(o).emoji, `${q.p} ${o}`)
})

test('no hay preguntas repetidas', () => {
  const claves = Object.values(banco).flat().map((q) => normalizar(q.p))
  assert.equal(new Set(claves).size, claves.length)
})
