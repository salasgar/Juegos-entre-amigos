import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizar, separarEmoji } from '../js/nucleo/texto.js'
import parejas from './impostor.js'

const todas = Object.entries(parejas).flatMap(([nivel, lista]) => lista.map((p) => ({ nivel, ...p })))

test('hay 60 parejas o más por nivel', () => {
  assert.deepEqual(Object.keys(parejas), ['1', '2', '3', '4'])
  for (const n of [1, 2, 3, 4]) assert.ok(parejas[n].length >= 60, `nivel ${n}: ${parejas[n].length}`)
})

test('no hay parejas repetidas ni del revés, tampoco entre niveles', () => {
  const vistas = new Set()
  for (const { a, b } of todas) {
    const clave = [a, b].map(normalizar).sort().join('/')
    assert.ok(!vistas.has(clave), `«${a} / ${b}» está repetida`)
    vistas.add(clave)
  }
})

test('ninguna palabra sale en más de dos parejas del mismo nivel', () => {
  for (const [nivel, lista] of Object.entries(parejas)) {
    const veces = {}
    for (const palabra of lista.flatMap(({ a, b }) => [a, b])) {
      const clave = normalizar(palabra)
      veces[clave] = (veces[clave] ?? 0) + 1
      assert.ok(veces[clave] <= 2, `«${palabra}» sale demasiado en el nivel ${nivel}`)
    }
  }
})

test('ninguna palabra contiene a la otra, caben en la pantalla y solo el nivel 1 lleva emoji', () => {
  for (const { nivel, a, b } of todas) {
    const [x, y] = [normalizar(a), normalizar(b)]
    assert.ok(!x.includes(y) && !y.includes(x), `«${a} / ${b}»: una contiene a la otra`)
    for (const palabra of [a, b]) {
      const { emoji, texto } = separarEmoji(palabra)
      assert.equal(Boolean(emoji), nivel === '1', `emoji: «${palabra}»`)
      assert.match(texto, /^[A-ZÁÉÍÓÚÑ].*[^\s.,]$/u, `empieza en mayúscula y acaba sin punto: «${palabra}»`)
      assert.ok(texto.length <= (nivel === '1' ? 18 : 24), `demasiado larga: «${palabra}»`)
    }
    if (nivel === '1') assert.notEqual(separarEmoji(a).emoji, separarEmoji(b).emoji, `«${a} / ${b}» tienen el mismo emoji`)
  }
})
