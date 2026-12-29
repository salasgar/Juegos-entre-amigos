import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const manda = { anfitrion: true }
const jugar = (cuantos, modo, opciones = {}) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla: 5 })
const frases = (id) => ({ tipo: 'escribir', verdades: [`uno de ${id}`, `dos de ${id}`], trola: `trola de ${id}` })
const escribirTodos = (p) => { for (const { id } of [...p.jugadores]) p.enviar(frases(p.toca?.id ?? id), p.toca?.id ?? id) }

for (const modo of ['mesa', 'sala']) {
  for (const n of [3, 10]) {
    test(`partida entera de dos rondas, ${modo}, ${n} jugadores`, () => {
      const p = jugar(n, modo, { rondas: 2 })
      const autores = []
      while (!p.terminada) {
        if (p.estado.fase === 'escribir') escribirTodos(p)
        const { autor, textos } = p.vista()
        autores.push(autor)
        const trola = textos.indexOf(`trola de ${autor}`)
        assert.ok(trola >= 0)
        for (const j of [null, ...p.jugadores.map((x) => x.id)]) assert.ok(!('trola' in p.vista(j)) && !('votos' in p.vista(j)))
        // Acierta solo quien va detrás del autor.
        const otros = p.jugadores.map((j) => j.id).filter((id) => id !== autor)
        if (modo === 'sala') for (const id of otros) p.enviar({ tipo: 'votar', i: id === otros[0] ? trola : (trola + 1) % 3 }, id)
        else {
          p.enviar({ tipo: 'ver' })
          assert.equal(p.vista().trola, trola)
          p.enviar({ tipo: 'aciertan', ids: [otros[0], autor] })
        }
        assert.deepEqual(p.estado.aciertan, [otros[0]])
        assert.equal(p.estado.enganados, n - 2)
        p.enviar({ tipo: 'seguir' }, 'j1', manda)
      }
      assert.equal(autores.length, 2 * n)
      assert.equal(new Set(autores.slice(0, n)).size, n)
      assert.equal(Object.values(p.puntuaciones).reduce((a, b) => a + b), 2 * n * (n - 1))
    })
  }
}

test('forzar: quien no ha escrito se queda sin turno, y sin votos nadie puntúa', () => {
  const p = jugar(3, 'sala')
  p.enviar({ tipo: 'forzar' }, 'j1', manda) // sin nada escrito, no hay con qué jugar
  assert.equal(p.estado.fase, 'escribir')
  p.enviar(frases('j2'), 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.deepEqual(p.estado.orden, ['j2'])
  p.ignora({ tipo: 'votar', i: 0 }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 0, j3: 0 })
  p.enviar({ tipo: 'seguir' }, 'j1', manda)
  assert.ok(p.terminada)
})

test('frases vacías o raras, y votos raros, se ignoran', () => {
  const p = jugar(3, 'sala')
  for (const a of [{ verdades: ['a', ' '], trola: 'c' }, { verdades: ['a'], trola: 'c' }, { verdades: 'ab', trola: 'c' }, { verdades: ['a', 'b'] }, { verdades: ['a', 3], trola: 'c' }]) {
    p.ignora({ tipo: 'escribir', ...a }, 'j1')
  }
  escribirTodos(p)
  const otro = p.jugadores.find((j) => j.id !== p.vista().autor).id
  for (const i of [3, -1, '0', null]) p.ignora({ tipo: 'votar', i }, otro)
})
