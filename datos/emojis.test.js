import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import titulos, { PALETA } from './emojis.js'

test('40 títulos o más por nivel, sin repetir, y 10 o más de cada clase', () => {
  for (const nivel of [2, 3, 4]) {
    const lista = titulos[nivel]
    assert.ok(lista.length >= 40, `nivel ${nivel}: ${lista.length}`)
    assert.equal(new Set(lista.map((x) => normalizar(x.t))).size, lista.length)
    for (const c of new Set(lista.map((x) => x.c))) assert.ok(lista.filter((x) => x.c === c).length >= 10, `${nivel} ${c}`)
    for (const { t } of lista) assert.ok(t.length <= 52, t)
  }
})

test('la paleta no repite ninguno', () => {
  assert.equal(new Set(PALETA).size, PALETA.length)
  assert.ok(PALETA.length >= 150)
})
