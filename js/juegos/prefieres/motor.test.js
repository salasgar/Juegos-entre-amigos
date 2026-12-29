import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const manda = { anfitrion: true }
const jugar = (cuantos, { modo = 'mesa', vueltas = 1 } = {}) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones: { vueltas } })

for (const n of [2, 5, 12]) {
  test(`sala, ${n} jugadores: cada uno protagoniza una vez por vuelta y puntúan quienes aciertan`, () => {
    const p = jugar(n, { modo: 'sala', vueltas: 2 })
    const protas = {}
    while (!p.terminada) {
      const { prota } = p.estado
      protas[prota] = (protas[prota] ?? 0) + 1
      for (const { id } of [...p.jugadores].reverse()) {
        for (const otro of p.jugadores) {
          const v = p.vista(otro.id)
          assert.ok(!('elecciones' in v) && !('eleccion' in v))
          assert.equal(v.mia, p.estado.elecciones[otro.id] ?? null)
        }
        p.enviar({ tipo: 'elegir', opcion: id === 'j2' ? 0 : 1 }, id)
      }
      const aciertan = prota === 'j2' ? [] : p.jugadores.map((j) => j.id).filter((id) => id !== prota && id !== 'j2')
      assert.deepEqual(p.estado.aciertan, aciertan)
      p.enviar({ tipo: 'seguir' }, 'j1', manda)
    }
    assert.ok(p.jugadores.every((j) => protas[j.id] === 2))
    assert.equal(p.puntuaciones.j2, 0)
  })

  test(`mesa, ${n} jugadores: elige en privado, adivinan con el dedo y se apunta`, () => {
    const p = jugar(n)
    while (!p.terminada) {
      const { prota } = p.estado
      assert.deepEqual(p.toca, { id: prota, privado: true })
      p.enviar({ tipo: 'elegir', opcion: 1 }, prota)
      assert.equal(p.toca, null)
      assert.ok(!('eleccion' in p.vista()), 'aún es secreto')
      p.enviar({ tipo: 'ver' })
      assert.equal(p.vista().eleccion, 1)
      p.enviar({ tipo: 'aciertan', ids: ['j1', 'j2', 'j99'] })
      p.enviar({ tipo: 'seguir' })
    }
    assert.equal(p.puntuaciones.j1, n - 1, 'todas menos la suya')
  })
}

test('forzar: sin el protagonista se salta la ronda; con él, cuentan las que haya', () => {
  const p = jugar(3, { modo: 'sala' })
  p.enviar({ tipo: 'elegir', opcion: 0 }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.equal(p.estado.prota, 'j2')
  p.enviar({ tipo: 'elegir', opcion: 0 }, 'j2')
  p.enviar({ tipo: 'elegir', opcion: 0 }, 'j3')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 0, j3: 1 })
})

test('solo el protagonista cambia la pregunta, y antes de contestar', () => {
  const p = jugar(3, { modo: 'sala' })
  p.ignora({ tipo: 'otra' }, 'j2')
  const antes = p.estado.dilema
  p.enviar({ tipo: 'elegir', opcion: 0 }, 'j2')
  p.enviar({ tipo: 'otra' }, 'j1')
  assert.notDeepEqual(p.estado.dilema, antes)
  assert.deepEqual(p.estado.elecciones, {}, 'lo contestado era de la otra pregunta')
  for (const opcion of [2, -1, '0', null, true]) p.ignora({ tipo: 'elegir', opcion }, 'j1')
  p.enviar({ tipo: 'elegir', opcion: 0 }, 'j1')
  p.ignora({ tipo: 'otra' }, 'j1')
})
