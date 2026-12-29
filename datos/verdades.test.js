import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar } from '../js/nucleo/texto.js'
import ideas from './verdades.js'

test('30 ideas o más, distintas y cortas', () => {
  assert.ok(ideas.length >= 30)
  assert.equal(new Set(ideas.map(normalizar)).size, ideas.length)
  for (const i of ideas) assert.ok(i.length <= 60 && /^[A-ZÁÉÍÓÚÑ].*[^.\s]$/.test(i), i)
})
