import assert from 'node:assert/strict'
import { test } from 'node:test'
import { montar } from '../js/juegos/cuento/motor.js'
import { normalizar } from '../js/nucleo/texto.js'
import { cuentos, tipos } from './cuento.js'

const huecosDe = (texto) => new Map([...texto.matchAll(/\{(\d+):(\w+)\}/g)].map((m) => [Number(m[1]), m[2]]))

test('unos veinte tipos, con todas las peticiones de su nivel mínimo en adelante', () => {
  assert.ok(Object.keys(tipos).length >= 18)
  for (const [id, tipo] of Object.entries(tipos)) {
    assert.ok(tipo.emoji && tipo.forma && tipo.ej && tipo.min >= 1 && tipo.min <= 4, id)
    for (const nivel of [1, 2, 3, 4]) {
      assert.equal(Boolean(tipo.pide[nivel]), nivel >= tipo.min, `${id}, nivel ${nivel}`)
      if (tipo.pide[nivel]) assert.ok(tipo.pide[nivel].length <= 90, `${id}: petición larga`)
    }
  }
})

test('veinte cuentos o más, variados, sin repetir y de 90 a 150 palabras', () => {
  assert.ok(cuentos.length >= 20)
  assert.equal(new Set(cuentos.map((c) => normalizar(c.titulo))).size, cuentos.length)
  assert.equal(new Set(cuentos.map((c) => normalizar(c.texto))).size, cuentos.length)
  assert.ok(new Set(cuentos.map((c) => c.clase)).size >= 10)
  for (const c of cuentos) {
    assert.ok(c.titulo.trim() && c.clase.trim(), c.titulo)
    const palabras = c.texto.replace(/\{[^}]*\}/g, 'x').split(/\s+/).length
    assert.ok(palabras >= 90 && palabras <= 150, `${c.titulo}: ${palabras} palabras`)
  }
  assert.ok(cuentos.filter((c) => huecosDe(c.texto).size === 12).length >= 8, 'para que con 12 jugadores nadie se quede sin palabra')
})

test('los huecos están numerados seguidos, con tipos que existen y repeticiones de huecos anteriores', () => {
  for (const c of cuentos) {
    const huecos = huecosDe(c.texto)
    assert.ok(huecos.size >= 8 && huecos.size <= 12, `${c.titulo}: ${huecos.size} huecos`)
    assert.deepEqual([...huecos.keys()], [...huecos.keys()].map((_, i) => i + 1), c.titulo)
    for (const tipo of huecos.values()) assert.ok(tipos[tipo], `${c.titulo}: ${tipo}`)
    for (const [, n] of c.texto.matchAll(/\{(\d+)\}/g)) assert.ok(huecos.has(Number(n)), `${c.titulo}: {${n}}`)
  }
})

test('cada cuento se puede repartir con solo jugadores de nivel 1 y 2', () => {
  for (const c of cuentos) {
    const askables = [...huecosDe(c.texto).values()].filter((t) => tipos[t].min <= 2)
    assert.ok(askables.length >= 8, c.titulo)
    assert.ok(huecosDe(c.texto).size - askables.length <= 1, `${c.titulo}: demasiados huecos solo para mayores`)
  }
})

test('con dos juegos de respuestas no queda ninguna llave ni contracción sin hacer', () => {
  const juegos = [
    () => null, // las de ejemplo
    (tipo) => (['lugar', 'cuerpo', 'deporte'].includes(tipo) ? 'el garaje' : ['adverbio'].includes(tipo) ? 'felizmente' : 'una cosa rarísima'),
  ]
  for (const c of cuentos) {
    for (const respuesta of juegos) {
      const huecos = [...huecosDe(c.texto)].map(([n, tipo]) => ({ n, tipo, de: null, palabra: respuesta(tipo) ?? tipos[tipo].ej }))
      const texto = montar(c.texto, huecos).map((t) => t.t ?? t.palabra).join('')
      assert.ok(!/[{}]|undefined|null/.test(texto), `${c.titulo}: ${texto}`)
      assert.ok(!/\b(de|a) el\b/i.test(texto), `${c.titulo}: ${texto}`)
    }
  }
})
