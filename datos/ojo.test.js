import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import preguntas, { DIBUJOS } from './ojo.js'

test('30 preguntas o más por nivel, sin repetir y con el formato que toca', () => {
  const vistas = new Set()
  for (const nivel of [2, 3, 4]) {
    assert.ok(preguntas[nivel].length >= 30, `nivel ${nivel}: ${preguntas[nivel].length}`)
    for (const { p, r, u, e } of preguntas[nivel]) {
      assert.match(p, /¿.+\?$/, p)
      assert.ok(p.length <= 110, `larga: «${p}»`)
      assert.ok(Number.isInteger(r) && r > 0 && r < 10_000_000, p)
      assert.equal(typeof u, 'string')
      assert.equal(typeof e, 'string')
      assert.ok(!e || /[.…]$/.test(e), e)
      if (/^¿En qué año/.test(p)) assert.ok(u === '' && r <= 2026, p)
      assert.ok(!vistas.has(normalizar(p)), p)
      vistas.add(normalizar(p))
    }
  }
})

test('las que son una cuenta están bien hechas', () => {
  const r = (trozo) => Object.values(preguntas).flat().find((x) => x.p.includes(trozo)).r
  const suma = (n) => (n * (n + 1)) / 2
  assert.equal(r('minutos tiene un día'), 24 * 60)
  assert.equal(r('horas tiene una semana'), 7 * 24)
  assert.equal(r('segundos tiene un día'), 24 * 3600)
  assert.equal(r('horas tiene un año'), 365 * 24)
  assert.equal(r('fichas tiene un dominó'), suma(7))
  assert.equal(r('puntos suman todas las fichas'), suma(6) * 8)
  assert.equal(r('caras de un dado'), suma(6))
  assert.equal(r('del 1 al 100'), suma(100))
  assert.equal(r('se dan la mano'), suma(9))
  assert.equal(r('moneda de euro'), 1 + 2 + 5 + 10 + 20 + 50 + 100 + 200)
  assert.equal(r('de todos los tamaños'), [1, 2, 3, 4, 5, 6, 7, 8].reduce((s, n) => s + n * n, 0))
  assert.equal(r('sudoku terminado'), 9 * suma(9))
  assert.equal(r('diez veces'), 2 ** 10)
  assert.equal(r('Cien Años'), 1453 - 1337)
})

test('hay dibujos variados', () => assert.ok(new Set(DIBUJOS).size >= 12))
