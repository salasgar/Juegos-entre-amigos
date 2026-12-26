// El formato que tienen que cumplir todos los bancos de preguntas. No comprueba cuántas hay ni si son verdad.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BANCOS, TEMAS } from '../../js/nucleo/preguntas.js'
import { normalizar, separarEmoji } from '../../js/nucleo/texto.js'

const cada = (fn) => {
  for (const [tema, banco] of Object.entries(BANCOS)) {
    for (const [nivel, lista] of Object.entries(banco)) lista.forEach((q) => fn(q, `${tema}, nivel ${nivel}: «${q.p}»`, Number(nivel)))
  }
}

test('hay un banco por tema, con los cuatro niveles', () => {
  assert.deepEqual(Object.keys(BANCOS).sort(), TEMAS.map((t) => t.id).sort())
  for (const [tema, banco] of Object.entries(BANCOS)) {
    assert.deepEqual(Object.keys(banco), ['1', '2', '3', '4'], tema)
    for (const nivel of [1, 2, 3, 4]) assert.ok(banco[nivel].length >= 3, `${tema}, nivel ${nivel}`)
  }
})

test('cada pregunta: enunciado, cuatro opciones distintas y dificultad de 1 a 3', () => {
  cada((q, donde) => {
    assert.deepEqual(Object.keys(q).filter((k) => !['p', 'o', 'd', 'e'].includes(k)), [], `campos de más en ${donde}`)
    assert.ok(typeof q.p === 'string' && q.p === q.p.trim() && q.p.includes('?'), donde)
    assert.equal((q.p.match(/¿/g) ?? []).length, (q.p.match(/\?/g) ?? []).length, `signos de interrogación en ${donde}`)
    assert.ok(Array.isArray(q.o) && q.o.length === 4, `cuatro opciones en ${donde}`)
    q.o.forEach((o) => assert.ok(typeof o === 'string' && o !== '' && o === o.trim(), `opción vacía o con espacios en ${donde}`))
    assert.equal(new Set(q.o.map((o) => o.toLowerCase())).size, 4, `opciones repetidas en ${donde}`)
    assert.ok([1, 2, 3].includes(q.d), `dificultad en ${donde}`)
    if ('e' in q) assert.ok(typeof q.e === 'string' && q.e.trim() !== '', `explicación vacía en ${donde}`)
  })
})

test('en el nivel 1, cada opción empieza por un emoji y tiene como mucho tres palabras', () => {
  cada((q, donde, nivel) => {
    if (nivel !== 1) return
    for (const o of q.o) {
      const { emoji, texto } = separarEmoji(o)
      assert.ok(emoji && texto, `«${o}» en ${donde}`)
      assert.ok(texto.split(' ').length <= 3, `«${o}» en ${donde}`)
    }
  })
})

test('no hay preguntas repetidas, tampoco entre temas ni niveles', () => {
  const vistas = new Map()
  cada((q, donde) => {
    const clave = normalizar(q.p)
    assert.ok(!vistas.has(clave), `${donde} ya está en ${vistas.get(clave)}`)
    vistas.set(clave, donde)
  })
})
