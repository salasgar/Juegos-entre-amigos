import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clave } from '../js/juegos/farol/motor.js'
import { normalizar } from '../js/nucleo/texto.js'
import banco from './farol.js'

const todos = Object.entries(banco).flatMap(([nivel, lista]) => lista.map((d) => ({ nivel, ...d })))

test('mínimos por nivel: 45, 45 y 70, con 40 palabras o más en el 4', () => {
  assert.deepEqual(Object.keys(banco), ['2', '3', '4'])
  assert.ok(banco[2].length >= 45, `nivel 2: ${banco[2].length}`)
  assert.ok(banco[3].length >= 45, `nivel 3: ${banco[3].length}`)
  assert.ok(banco[4].length >= 70, `nivel 4: ${banco[4].length}`)
  assert.ok(banco[4].filter((d) => d.tipo === 'palabra').length >= 40)
})

test('ninguna pregunta se repite, tampoco entre niveles', () => {
  const vistas = new Set()
  for (const { p } of todos) {
    const k = normalizar(p)
    assert.ok(!vistas.has(k), `«${p}» está repetida`)
    vistas.add(k)
  }
})

test('cada dato está completo, con tres señuelos distintos entre sí y de la verdad', () => {
  for (const d of todos) {
    assert.ok(['dato', 'palabra'].includes(d.tipo), d.p)
    for (const texto of [d.p, d.r, d.fuente, ...d.f]) {
      assert.ok(typeof texto === 'string' && texto && texto.trim() === texto, `vacío o con espacios: ${d.p}`)
    }
    assert.equal(d.f.length, 3, d.p)
    assert.equal(new Set([d.r, ...d.f].map(clave)).size, 4, `respuestas repetidas en «${d.p}»`)
    for (const texto of [d.r, ...d.f]) assert.ok(texto.length <= 80 && !/[.;:,]$/.test(texto), `«${texto}»`)
  }
})

test('los datos llevan un hueco y respuesta corta; las palabras, una definición de 12 palabras como mucho', () => {
  for (const d of todos) {
    if (d.tipo === 'dato') {
      assert.equal(d.p.split('___').length, 2, d.p)
      for (const texto of [d.r, ...d.f]) assert.ok(texto.split(' ').length <= 4, `demasiado larga: «${texto}» (${d.p})`)
    } else {
      assert.ok(!d.p.includes('___') && !d.p.includes(' '), d.p)
      for (const texto of [d.r, ...d.f]) assert.ok(texto.split(' ').length <= 12, `demasiado larga: «${texto}» (${d.p})`)
    }
  }
})
