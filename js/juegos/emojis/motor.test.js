import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const manda = { anfitrion: true }
const jugar = (cuantos, modo, opciones = {}) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla: 6 })
const EMOJIS = { tipo: 'enviar', emojis: ['🐺', '👵', '🐺'] }

for (const n of [3, 10]) {
  test(`mesa, ${n} jugadores: partida entera`, () => {
    const p = jugar(n, 'mesa', { vueltas: 1 })
    while (!p.terminada) {
      const { autor, titulo } = p.estado
      assert.deepEqual(p.toca, { id: autor, privado: true })
      assert.equal(p.vista(autor).titulo, titulo.t)
      assert.equal(p.vista().titulo, null)
      p.enviar(EMOJIS, autor)
      assert.ok(!JSON.stringify(p.vista()).includes(titulo.t))
      p.ignora({ tipo: 'acierta', id: autor })
      p.enviar({ tipo: 'acierta', id: autor === 'j1' ? null : 'j1' })
      p.enviar({ tipo: 'seguir' })
    }
    assert.equal(p.puntuaciones.j1, 2 * (n - 1))
    assert.equal(p.puntuaciones.j2, 1)
  })

  test(`sala, ${n} jugadores: partida entera`, () => {
    const p = jugar(n, 'sala', { vueltas: 2 })
    while (!p.terminada) {
      const { autor, titulo, opciones } = p.estado
      assert.equal(new Set(opciones).size, 6)
      const otros = p.jugadores.map((j) => j.id).filter((id) => id !== autor)
      for (const id of otros) assert.equal(p.vista(id).titulo, null)
      p.enviar(EMOJIS, autor)
      p.ignora({ tipo: 'responder', i: 0 }, autor)
      for (const id of otros) {
        assert.ok(!('titulo' in p.vista(id)))
        p.enviar({ tipo: 'responder', i: opciones.indexOf(titulo.t) }, id)
      }
      assert.deepEqual(p.estado.aciertan, otros)
      p.enviar({ tipo: 'seguir' }, 'j1', manda)
    }
    for (const j of p.jugadores) assert.equal(p.puntuaciones[j.id], 2 * (2 * (n - 1) + Math.min(3, n - 1)))
  })
}

test('emojis raros, de más o de quien no toca se ignoran; se puede pedir otro título', () => {
  const p = jugar(3, 'sala')
  for (const emojis of [[], ['hola'], Array(7).fill('🐺'), '🐺', null]) p.ignora({ tipo: 'enviar', emojis }, 'j1')
  p.ignora(EMOJIS, 'j2')
  p.ignora({ tipo: 'otro' }, 'j2')
  const antes = p.estado.titulo.t
  p.enviar({ tipo: 'otro' }, 'j1')
  assert.notEqual(p.estado.titulo.t, antes)
  assert.ok(p.estado.opciones.includes(p.estado.titulo.t))
})

test('forzar: salta a quien no está y cierra las respuestas que falten', () => {
  const p = jugar(3, 'sala')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j2', manda)
  assert.equal(p.estado.autor, 'j2')
  p.enviar(EMOJIS, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 0, j3: 0 })
})
