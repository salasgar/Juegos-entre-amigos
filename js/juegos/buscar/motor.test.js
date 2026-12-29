import assert from 'node:assert/strict'
import { test } from 'node:test'
import cosas from '../../../datos/buscar.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const jugar = (cuantos, opciones = {}) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), opciones, semilla: 3 })

test('partida entera: puntos por orden de llegada y sin repetir cosas', () => {
  for (const n of [2, 5, 12]) {
    const p = jugar(n, { rondas: 6 })
    const salidas = new Set()
    for (let r = 1; r <= 6; r++) {
      p.enviar({ tipo: 'ya' })
      salidas.add(p.vista().cosa)
      for (const j of p.jugadores) p.enviar({ tipo: 'llega', id: j.id })
      p.enviar({ tipo: 'parar' })
      p.enviar({ tipo: 'seguir' })
    }
    assert.ok(p.terminada)
    assert.equal(salidas.size, 6)
    p.jugadores.forEach((j, i) => assert.equal(p.puntuaciones[j.id], 6 * [3, 2, 1][Math.min(i, 2)]))
  }
})

test('el tiempo cierra la ronda; quien no ha llegado no puntúa; tocar dos veces borra', () => {
  const p = jugar([4, 3, 2], { segundos: 45, rondas: 1 })
  p.enviar({ tipo: 'ya' })
  assert.equal(p.vista().plazo.total, 45_000)
  p.enviar({ tipo: 'llega', id: 'j1' })
  p.enviar({ tipo: 'llega', id: 'j2' })
  p.enviar({ tipo: 'llega', id: 'j1' }) // no valía
  p.ignora({ tipo: 'otra' })
  p.ignora({ tipo: 'llega', id: 'j9' })
  p.ignora({ tipo: 'tiempo' })
  p.vencer()
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 3, j3: 0 })
})

test('las cosas son del nivel más bajo del grupo y del sitio elegido', () => {
  for (const [niveles, nivel] of [[[4, 1], 1], [[2, 3], 2], [[4, 3], 3], [[4, 4], 3]]) {
    for (const sitio of ['casa', 'parque']) {
      const p = jugar(niveles, { sitio })
      p.enviar({ tipo: 'ya' })
      assert.ok(cosas[sitio][nivel].includes(p.vista().cosa))
    }
  }
})

test('se puede pedir otra cosa antes de que llegue nadie', () => {
  const p = jugar(2)
  p.enviar({ tipo: 'ya' })
  const antes = p.vista().cosa
  p.enviar({ tipo: 'otra' })
  assert.notEqual(p.vista().cosa, antes)
})
