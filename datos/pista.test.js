import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import palabras from './pista.js'

test('60 palabras por nivel, una sola palabra cada una y sin repetir', () => {
  const vistas = new Set()
  for (const nivel of [2, 3, 4]) {
    assert.ok(palabras[nivel].length >= 60, `nivel ${nivel}: ${palabras[nivel].length}`)
    for (const p of palabras[nivel]) {
      assert.match(p, /^[A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{2,14}$/, p)
      assert.ok(!vistas.has(normalizar(p)), `repetida: ${p}`)
      vistas.add(normalizar(p))
    }
  }
})
