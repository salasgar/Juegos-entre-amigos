import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import banco from './telefono.js'

const todas = Object.entries(banco).flatMap(([nivel, lista]) => lista.map((frase) => ({ nivel: Number(nivel), frase })))

test('hay 60 frases o más por nivel', () => {
  assert.deepEqual(Object.keys(banco), ['1', '2', '3', '4'])
  for (const n of [1, 2, 3, 4]) assert.ok(banco[n].length >= 60, `nivel ${n}: ${banco[n].length}`)
})

test('no hay frases repetidas, tampoco entre niveles', () => {
  const claves = todas.map(({ frase }) => normalizar(separarEmoji(frase).texto))
  assert.equal(new Set(claves).size, claves.length, claves.filter((c, i) => claves.indexOf(c) !== i).join(', '))
})

test('ninguna está vacía y todas caben', () => {
  for (const { frase } of todas) {
    const { texto } = separarEmoji(frase)
    assert.ok(texto.trim().length > 3 && frase === frase.trim(), `«${frase}»`)
    assert.ok(texto.length <= 60, `demasiado larga: «${frase}»`)
  }
})

test('en el nivel 1 todas llevan emoji y son cortas; en los demás, ninguna', () => {
  for (const { nivel, frase } of todas) {
    const { emoji, texto } = separarEmoji(frase)
    assert.equal(Boolean(emoji), nivel === 1, `«${frase}»`)
    if (nivel === 1) assert.ok(texto.split(' ').length <= 6 && texto.length <= 30, `«${frase}»`)
  }
})
