import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { puntosPor } from './motor.js'

const jugar = (cuantos, { modo = 'mesa', opciones = {}, semilla = 1 } = {}) =>
  simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla })

/** Hasta el resultado, solo quien guía tiene el punto, y nadie sabe dónde han marcado los demás. */
function sinSecretos(p) {
  for (const id of [null, ...p.jugadores.map((j) => j.id)]) {
    const v = p.vista(id)
    assert.equal(v.objetivo, id === p.estado.guia ? p.estado.objetivo : null)
    assert.equal(v.marcas, undefined)
  }
}

test('puntos según la distancia', () => {
  assert.deepEqual([0, 5, 6, 12, 13, 20, 21, 90].map(puntosPor), [3, 3, 2, 2, 1, 1, 0, 0])
})

for (const modo of ['mesa', 'sala']) {
  for (const n of [2, 5, 12]) {
    test(`partida entera, ${modo}, ${n} jugadores: cada uno guía una vez por vuelta`, () => {
      const p = jugar(n, { modo, opciones: { vueltas: 2 } })
      const guias = {}
      while (!p.terminada) {
        const { guia, objetivo } = p.estado
        guias[guia] = (guias[guia] ?? 0) + 1
        if (modo === 'mesa') assert.deepEqual(p.toca, { id: guia, privado: true })
        sinSecretos(p)
        p.enviar({ tipo: 'lista' }, guia)
        sinSecretos(p)
        const otros = p.jugadores.map((j) => j.id).filter((id) => id !== guia).reverse()
        for (let i = 0; i < otros.length; i++) {
          const id = modo === 'mesa' ? p.toca.id : otros[i]
          p.enviar({ tipo: 'marcar', valor: objetivo }, id)
          if (i < otros.length - 1) sinSecretos(p)
        }
        assert.equal(p.estado.fase, 'resultado')
        assert.ok(p.jugadores.every((j) => p.estado.ganan[j.id] === 3))
        p.enviar({ tipo: 'seguir' }, 'j1', { anfitrion: true })
      }
      assert.ok(p.jugadores.every((j) => guias[j.id] === 2 && p.puntuaciones[j.id] === 6 * n))
    })
  }
}

test('quien guía se lleva la media redondeada; quien no ha marcado, nada', () => {
  const p = jugar(4, { modo: 'sala' })
  p.enviar({ tipo: 'lista' }, 'j1')
  const { objetivo } = p.estado
  const lejos = objetivo > 50 ? 0 : 100
  p.enviar({ tipo: 'marcar', valor: objetivo }, 'j3')
  p.enviar({ tipo: 'marcar', valor: lejos }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true })
  assert.deepEqual(p.estado.ganan, { j3: 3, j2: 0, j1: 2 })
  assert.equal(p.puntuaciones.j4, 0)
})

test('lo que no toca se ignora', () => {
  const p = jugar(3, { modo: 'sala' })
  p.ignora({ tipo: 'lista' }, 'j2')
  p.ignora({ tipo: 'otra' }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'otra' }, 'j1')
  p.enviar({ tipo: 'lista' }, 'j1')
  p.ignora({ tipo: 'marcar', valor: 50 }, 'j1')
  for (const valor of [-1, 101, '50', null, NaN]) p.ignora({ tipo: 'marcar', valor }, 'j2')
  p.enviar({ tipo: 'marcar', valor: 50 }, 'j2')
  p.ignora({ tipo: 'marcar', valor: 60 }, 'j2')
})

test('en sala, si quien guía se ha ido, se salta su ronda', () => {
  const p = jugar(3, { modo: 'sala', opciones: { vueltas: 1 } })
  p.enviar({ tipo: 'forzar' }, 'j2', { anfitrion: true })
  assert.equal(p.estado.guia, 'j2')
  assert.equal(p.estado.ronda, 2)
})
