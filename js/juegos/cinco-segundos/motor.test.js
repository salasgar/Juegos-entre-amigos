import assert from 'node:assert/strict'
import { test } from 'node:test'
import condiciones from '../../../datos/cinco-segundos.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

/** Un turno entero. `logrado` decide el veredicto. */
function jugarTurno(partida, logrado) {
  assert.ok(partida.enviar({ tipo: 'comenzar' }))
  if (partida.vista().fase === 'lectura') assert.ok(partida.enviar({ tipo: 'leido' }))
  partida.vencer()
  assert.ok(partida.enviar({ tipo: 'veredicto', logrado }))
}

for (const n of [2, 5, 10]) {
  test(`partida entera con ${n} jugadores de niveles mezclados`, () => {
    const partida = simular(motor, { jugadores: jugadoresDePrueba(n), semilla: n })
    const esperados = Object.fromEntries(partida.jugadores.map((j) => [j.id, 0]))
    const orden = []
    for (let i = 0; !partida.terminada; i++) {
      const { quien } = partida.vista()
      orden.push(quien)
      const logrado = i % 3 !== 0
      if (logrado) esperados[quien]++
      jugarTurno(partida, logrado)
    }
    const vuelta = partida.jugadores.map((j) => j.id)
    assert.deepEqual(orden, [...vuelta, ...vuelta, ...vuelta], 'tres rondas en el orden en que están sentados')
    assert.deepEqual(partida.puntuaciones, esperados)
    assert.equal(partida.toca, null)
  })
}

test('las cosas, el tiempo y la condición son los del nivel de cada uno', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4]), opciones: { rondas: 1 } })
  for (const [nivel, cosas, segundos] of [[1, 2, 10], [2, 3, 7], [3, 3, 5], [4, 3, 5]]) {
    partida.enviar({ tipo: 'comenzar' })
    const { reto } = partida.vista()
    assert.deepEqual([reto.cosas, reto.segundos], [cosas, segundos])
    assert.ok(condiciones[nivel].includes(reto.texto))
    partida.enviar({ tipo: 'leido' })
    assert.equal(motor.plazo(partida.estado).fin, partida.ahora + segundos * 1000)
    partida.vencer()
    partida.enviar({ tipo: 'veredicto', logrado: true })
  }
  assert.ok(partida.terminada)
})

test('con tiempo fijo, el mismo para todos', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 4]), opciones: { tiempo: 12 } })
  for (let i = 0; i < 2; i++) {
    partida.enviar({ tipo: 'comenzar' })
    assert.equal(partida.vista().reto.segundos, 12)
    partida.enviar({ tipo: 'leido' })
    partida.vencer()
    partida.enviar({ tipo: 'veredicto', logrado: true })
  }
})

test('a los peques se les lee antes de que corra el tiempo, y la lectura no puede colgar la partida', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 4]) })
  partida.enviar({ tipo: 'comenzar' })
  assert.equal(partida.vista().fase, 'lectura')
  partida.vencer() // nadie avisa de que ha acabado
  assert.equal(partida.vista().fase, 'reto')
  assert.equal(partida.vista().plazo.fin, partida.ahora + 10_000)
})

test('el tiempo no se acaba antes de tiempo, pero se puede parar a mano', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 4]) })
  partida.enviar({ tipo: 'comenzar' })
  partida.esperar(4000)
  partida.ignora({ tipo: 'tiempo' })
  assert.ok(partida.enviar({ tipo: 'parar' }))
  assert.equal(partida.vista().fase, 'veredicto')
})

test('las acciones fuera de sitio no hacen nada', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 3]) })
  for (const tipo of ['tiempo', 'veredicto', 'leido', 'parar', 'inventada', undefined]) partida.ignora({ tipo, logrado: true })
  partida.enviar({ tipo: 'comenzar' })
  for (const tipo of ['comenzar', 'veredicto', 'leido']) partida.ignora({ tipo, logrado: true })
  partida.vencer()
  for (const accion of [{ tipo: 'comenzar' }, { tipo: 'veredicto' }, { tipo: 'veredicto', logrado: 'sí' }]) partida.ignora(accion)
})

test('rebote: el siguiente puede robar el punto con la misma condición, una sola vez', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 2, 4]), opciones: { rebote: true, rondas: 1 } })
  partida.enviar({ tipo: 'comenzar' })
  const { texto } = partida.vista().reto
  partida.vencer()
  partida.enviar({ tipo: 'veredicto', logrado: false })
  assert.deepEqual([partida.vista().quien, partida.vista().robaA], ['j2', 'j1'])
  partida.enviar({ tipo: 'comenzar' })
  assert.deepEqual(partida.vista().reto, { texto, cosas: 3, segundos: 7 })
  partida.vencer()
  partida.enviar({ tipo: 'veredicto', logrado: true })
  assert.deepEqual(partida.puntuaciones, { j1: 0, j2: 1, j3: 0 })

  // Después juega su propio turno; si lo falla y el rebote también, se pasa al siguiente sin más rebotes.
  assert.deepEqual([partida.vista().quien, partida.vista().robaA, partida.vista().reto], ['j2', null, null])
  jugarTurno(partida, false)
  assert.equal(partida.vista().robaA, 'j2')
  jugarTurno(partida, false)
  assert.deepEqual([partida.vista().quien, partida.vista().robaA], ['j3', null])
  jugarTurno(partida, false) // el rebote del último es del primero
  assert.deepEqual([partida.vista().quien, partida.vista().robaA], ['j1', 'j3'])
  jugarTurno(partida, true)
  assert.ok(partida.terminada)
  assert.deepEqual(partida.puntuaciones, { j1: 1, j2: 1, j3: 0 })
})

test('no se repite ninguna condición en una partida larga', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 4, 4, 4]), opciones: { rondas: 10 } })
  const vistas = new Set()
  while (!partida.terminada) {
    partida.enviar({ tipo: 'comenzar' })
    vistas.add(partida.vista().reto.texto)
    partida.vencer()
    partida.enviar({ tipo: 'veredicto', logrado: true })
  }
  assert.equal(vistas.size, 40)
})
