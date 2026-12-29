import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { TAMANOS } from './motor.js'

const jugar = (cuantos, opciones = {}, semilla = 1) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), opciones, semilla })
const parejaDe = (p, i) => p.estado.cartas.findIndex((c, k) => k !== i && c === p.estado.cartas[i])
const libre = (p) => p.estado.de.findIndex((d) => !d)
const distinta = (p, i) => p.estado.cartas.findIndex((c, k) => !p.estado.de[k] && c !== p.estado.cartas[i])

test('partida entera con cada tamaño: quien acierta repite y se lleva todas', () => {
  for (const parejas of TAMANOS) {
    const p = jugar(3, { parejas })
    const quien = p.vista().quien
    assert.equal(p.estado.cartas.length, parejas * 2)
    for (let n = 0; n < parejas; n++) {
      assert.equal(p.vista().quien, quien)
      const i = libre(p)
      p.enviar({ tipo: 'levantar', i })
      p.enviar({ tipo: 'levantar', i: parejaDe(p, i) })
    }
    assert.equal(p.estado.fase, 'final')
    assert.equal(p.puntuaciones[quien], parejas)
    p.enviar({ tipo: 'seguir' })
    assert.ok(p.terminada)
  }
})

test('dos distintas: se ven un momento, se tapan y le toca al siguiente', () => {
  const p = jugar(2, {}, 4)
  const quien = p.vista().quien
  p.enviar({ tipo: 'levantar', i: 0 })
  p.ignora({ tipo: 'levantar', i: 0 })
  const otra = distinta(p, 0)
  p.enviar({ tipo: 'levantar', i: otra })
  assert.equal(p.estado.fase, 'ver')
  p.ignora({ tipo: 'levantar', i: libre(p) })
  p.ignora({ tipo: 'tapar' }) // aún no
  p.vencer()
  assert.equal(p.estado.fase, 'turno')
  assert.notEqual(p.vista().quien, quien)
  assert.ok(p.vista().cartas.every((c) => c.dibujo === null))
  assert.equal(p.vista().intentos, 1)
})

test('la vista no enseña lo que hay debajo de una carta tapada', () => {
  const p = jugar(2)
  const texto = JSON.stringify(p.vista())
  for (const dibujo of p.estado.cartas) assert.ok(!texto.includes(dibujo))
  p.enviar({ tipo: 'levantar', i: 3 })
  assert.deepEqual(p.vista().cartas.flatMap((c, i) => (c.dibujo ? [i] : [])), [3])
})

test('datos raros se ignoran, y en solitario se juega igual', () => {
  const p = jugar(1, { parejas: 7, tema: 'nada' })
  assert.equal(p.estado.cartas.length, 20)
  for (const i of [-1, 20, 1.5, '1', null]) p.ignora({ tipo: 'levantar', i })
  p.enviar({ tipo: 'levantar', i: 0 })
  p.enviar({ tipo: 'levantar', i: distinta(p, 0) })
  p.vencer()
  assert.equal(p.vista().quien, 'j1')
})
