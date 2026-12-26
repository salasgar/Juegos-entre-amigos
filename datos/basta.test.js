import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import basta from './basta.js'

test('hay 60 categorías o más, con suficientes de cada dificultad', () => {
  const de = (d) => basta.categorias.filter((c) => c.d === d).length
  assert.ok(basta.categorias.length >= 60)
  assert.ok(de(1) >= 15, `d1: ${de(1)}`)
  assert.ok(de(2) >= 20, `d2: ${de(2)}`)
  assert.ok(de(3) >= 20, `d3: ${de(3)}`)
  assert.equal(de(1) + de(2) + de(3), basta.categorias.length)
})

test('cada categoría tiene texto corto, emoji y no se repite', () => {
  const vistas = new Set()
  for (const { t, e } of basta.categorias) {
    assert.match(t, /^[A-ZÁÉÍÓÚÑ].*[^\s.,]$/u, `«${t}»`)
    assert.ok(t.length <= 40, `demasiado larga: «${t}»`)
    assert.match(e, /\p{Extended_Pictographic}/u, `sin emoji: «${t}»`)
    assert.ok(!vistas.has(normalizar(t)), `repetida: «${t}»`)
    vistas.add(normalizar(t))
  }
})

test('las letras de cada nivel son las de las reglas, sin repetir y sin Ñ', () => {
  const junta = (n) => Object.entries(basta.letras).filter(([k]) => Number(k) <= n).flatMap(([, l]) => l)
  assert.equal(junta(2).join(''), 'ABCDEFGLMPRST')
  assert.equal([...junta(3)].sort().join(''), 'ABCDEFGHIJLMNOPRSTUV')
  assert.equal([...junta(4)].sort().join(''), 'ABCDEFGHIJLMNOPQRSTUVYZ')
  assert.equal(new Set(junta(4)).size, junta(4).length)
})
