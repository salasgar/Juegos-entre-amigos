import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import preguntas from './quien.js'

const deNivel = (n) => preguntas.filter((p) => p.n === n)

test('hay 170 o más: 55 de peques, 55 de niños y 60 de jóvenes', () => {
  assert.ok(preguntas.length >= 170, `${preguntas.length}`)
  assert.ok(deNivel(1).length >= 55, `nivel 1: ${deNivel(1).length}`)
  assert.ok(deNivel(2).length >= 55, `nivel 2: ${deNivel(2).length}`)
  assert.ok(deNivel(3).length >= 60, `nivel 3: ${deNivel(3).length}`)
  for (const p of preguntas) assert.ok([1, 2, 3].includes(p.n), p.t)
})

test('ninguna está repetida', () => {
  const vistas = new Set()
  for (const { t } of preguntas) {
    const clave = normalizar(t)
    assert.ok(!vistas.has(clave), `«${t}» está repetida`)
    vistas.add(clave)
  }
})

test('empiezan por «…» y minúscula, sin interrogación ni punto, y caben en la pantalla', () => {
  for (const { t } of preguntas) {
    assert.match(t, /^…[a-záéíóúñ].*[^\s.?!,]$/u, t)
    assert.ok(t.length <= 80, `demasiado larga: «${t}»`)
  }
})

test('nada sobre el físico, la inteligencia, el dinero, las notas o la pareja', () => {
  const vetadas = /\b(gord|flac|fe[oa]\b|guap|tonto|torpe|dinero|rico|pobre|nota|suspend|novi|pareja|peso|alto de todos|bajit|llora)/
  for (const { t } of preguntas) assert.doesNotMatch(normalizar(t), vetadas, t)
})

test('las frases de título no necesitan saber si es chico o chica', () => {
  for (const { t } of preguntas) assert.doesNotMatch(t, /\b(él|ella|dormida|sentad[oa]|quieta|sola)\b/u, t)
})
