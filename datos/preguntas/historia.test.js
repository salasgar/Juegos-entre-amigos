// Mínimos y medidas del banco de «historia». El formato común lo comprueba formato.test.js.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../../js/nucleo/texto.js'
import banco from './historia.js'

const NIVELES = [1, 2, 3, 4]

test('al menos 55 preguntas por nivel y 18 de cada dificultad', () => {
  for (const n of NIVELES) {
    assert.ok(banco[n].length >= 55, `nivel ${n}: ${banco[n].length}`)
    for (const d of [1, 2, 3]) {
      const cuantas = banco[n].filter((q) => q.d === d).length
      assert.ok(cuantas >= 18, `nivel ${n}, dificultad ${d}: ${cuantas}`)
    }
  }
})

test('caben en un móvil: enunciado de 110 como mucho y opciones de 32', () => {
  for (const n of NIVELES) {
    for (const q of banco[n]) {
      assert.ok(q.p.length <= 110, q.p)
      for (const o of q.o) assert.ok(o.length <= 32, `«${o}» en ${q.p}`)
    }
  }
})

test('cuatro opciones distintas; en el nivel 1, con emoji', () => {
  for (const n of NIVELES) {
    for (const q of banco[n]) {
      assert.equal(new Set(q.o.map((o) => normalizar(separarEmoji(o).texto || o))).size, 4, q.p)
      if (n === 1) for (const o of q.o) assert.ok(separarEmoji(o).emoji, `«${o}» en ${q.p}`)
    }
  }
})

test('no hay preguntas repetidas', () => {
  const claves = NIVELES.flatMap((n) => banco[n].map((q) => normalizar(q.p)))
  assert.equal(new Set(claves).size, claves.length)
})
