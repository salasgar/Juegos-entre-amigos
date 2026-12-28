// Mínimos y longitudes del banco de ocio. El formato común lo vigila formato.test.js.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../../js/nucleo/texto.js'
import banco from './ocio.js'

const niveles = [1, 2, 3, 4]

test('ocio: al menos 55 preguntas por nivel y 18 de cada dificultad', () => {
  assert.deepEqual(Object.keys(banco), niveles.map(String))
  for (const n of niveles) {
    assert.ok(banco[n].length >= 55, `nivel ${n}: ${banco[n].length}`)
    for (const d of [1, 2, 3]) assert.ok(banco[n].filter((q) => q.d === d).length >= 18, `nivel ${n}, d ${d}`)
  }
})

test('ocio: enunciados de 110 caracteres y opciones de 32 como mucho', () => {
  for (const n of niveles) {
    for (const q of banco[n]) {
      assert.ok(q.p.length <= 110, q.p)
      for (const o of q.o) assert.ok(o.length <= 32, `«${o}» en «${q.p}»`)
    }
  }
})

test('ocio: opciones distintas, emoji en el nivel 1 y ninguna pregunta repetida', () => {
  const vistas = new Set()
  for (const n of niveles) {
    for (const q of banco[n]) {
      assert.equal(new Set(q.o.map((o) => normalizar(n === 1 ? separarEmoji(o).texto : o))).size, 4, q.p)
      if (n === 1) for (const o of q.o) assert.ok(separarEmoji(o).emoji, `«${o}» en «${q.p}»`)
      assert.ok(!vistas.has(normalizar(q.p)), `repetida: ${q.p}`)
      vistas.add(normalizar(q.p))
    }
  }
})
