import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const manda = { anfitrion: true }
const jugar = (cuantos, { modo = 'mesa', opciones = {}, semilla = 1 } = {}) =>
  simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla })

/** De la pregunta a la fase de responder. */
function hastaResponder(p) {
  if (p.estado.fase === 'pregunta') p.enviar({ tipo: 'seguir' }, 'j1', manda)
  if (p.estado.fase === 'mirar') p.vencer()
  assert.equal(p.estado.fase, 'responder')
}

for (const modo of ['mesa', 'sala']) {
  for (const niveles of [[4, 1], [4, 3, 3, 4, 3], [2, 2, 4, 3, 2, 2, 2, 2, 2, 2, 2, 2]]) {
    test(`partida entera, ${modo}, ${niveles.length} jugadores`, () => {
      const p = jugar(niveles, { modo, opciones: { preguntas: 6 } })
      const vistas = new Set()
      while (!p.terminada) {
        hastaResponder(p)
        const { r, nube, p: enunciado } = p.estado.pregunta
        if (niveles.includes(1)) assert.ok(nube && r >= 4 && r <= 20)
        if (!nube) vistas.add(enunciado)
        for (const [i, j] of [...p.jugadores].reverse().entries()) {
          const id = modo === 'mesa' ? p.toca.id : j.id
          const v = p.vista(id)
          assert.ok(!('r' in v) && !('respuestas' in v) && !('nube' in v) && !('e' in v), 'secretos')
          p.enviar({ tipo: 'responder', n: id === 'j1' ? r : r + 1 + i }, id)
        }
        assert.deepEqual(p.estado.ganan, { j1: 3 })
        p.enviar({ tipo: 'seguir' }, 'j1', manda)
      }
      assert.equal(p.puntuaciones.j1, 18)
      if (!niveles.includes(1)) assert.equal(vistas.size, 4, 'de seis, dos de contar y cuatro de datos distintas')
    })
  }
}

test('gana quien más se acerca, por arriba o por abajo, y los empates puntúan', () => {
  const p = jugar([4, 4, 4], { modo: 'sala', opciones: { tipo: 'datos' } })
  const { r } = p.estado.pregunta
  p.enviar({ tipo: 'responder', n: r + 2 }, 'j1')
  p.enviar({ tipo: 'responder', n: r - 2 }, 'j3')
  p.enviar({ tipo: 'responder', n: r + 3 }, 'j2')
  assert.deepEqual(p.estado.ganan, { j1: 2, j3: 2 })
})

test('forzar cierra con las que haya, también con ninguna; y solo el anfitrión', () => {
  const p = jugar([4, 4], { modo: 'sala', opciones: { tipo: 'datos' } })
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.equal(p.estado.fase, 'resultado')
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 0 })
})

test('números raros se ignoran, y no se cambia lo dicho', () => {
  const p = jugar([4, 4], { modo: 'sala', opciones: { tipo: 'datos' } })
  for (const n of [-1, 1.5, '7', null, 1e9]) p.ignora({ tipo: 'responder', n }, 'j1')
  p.enviar({ tipo: 'responder', n: 7 }, 'j1')
  p.ignora({ tipo: 'responder', n: 8 }, 'j1')
})

test('los dibujos: tantos como dice la respuesta, dentro del cuadro y en sitios distintos', () => {
  for (let semilla = 1; semilla <= 40; semilla++) {
    const p = jugar([(semilla % 4) + 1, 4], { semilla, opciones: { tipo: 'contar' } })
    const { r, nube } = p.estado.pregunta
    assert.equal(nube.sitios.puntos.length, r)
    assert.equal(new Set(nube.sitios.puntos.map(String)).size, r)
    assert.ok(nube.sitios.puntos.flat().every((x) => x > 0 && x < 100))
  }
})
