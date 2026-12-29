import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { rayasDe, TABLEROS } from './motor.js'

const jugar = (cuantos, tablero = 'pequeno', semilla = 1) =>
  simular(motor, { jugadores: jugadoresDePrueba(cuantos), opciones: { tablero }, semilla })
const todas = ([columnas, filas]) => [
  ...Array.from({ length: columnas * (filas + 1) }, (_, i) => `h${i}`),
  ...Array.from({ length: (columnas + 1) * filas }, (_, i) => `v${i}`),
]

test('partida entera en cada tablero: se reparten todas las cajitas', () => {
  for (const [nombre, medidas] of Object.entries(TABLEROS)) {
    for (const n of [2, 3, 6]) {
      const p = jugar(n, nombre, n)
      for (const raya of todas(medidas)) assert.ok(p.enviar({ tipo: 'raya', raya }), raya)
      assert.equal(p.estado.fase, 'final')
      assert.equal(Object.values(p.puntuaciones).reduce((a, b) => a + b), medidas[0] * medidas[1])
      p.enviar({ tipo: 'seguir' })
      assert.ok(p.terminada)
    }
  }
})

test('quien cierra una caja se la queda y repite; quien no, pasa el turno', () => {
  const p = jugar(2)
  const [uno, otro] = p.vista().quien === 'j1' ? ['j1', 'j2'] : ['j2', 'j1']
  const [a, b, c, d] = rayasDe(4, 3) // la del centro
  p.enviar({ tipo: 'raya', raya: a })
  assert.equal(p.vista().quien, otro)
  p.enviar({ tipo: 'raya', raya: b })
  p.enviar({ tipo: 'raya', raya: c })
  assert.equal(p.vista().quien, otro)
  p.enviar({ tipo: 'raya', raya: d })
  assert.equal(p.vista().cajas[4], otro)
  assert.deepEqual(p.puntuaciones, { [uno]: 0, [otro]: 1 })
  assert.equal(p.vista().quien, otro, 'repite')
})

test('una sola raya puede cerrar dos cajas', () => {
  const p = jugar(2)
  const comun = rayasDe(0, 3).find((r) => rayasDe(1, 3).includes(r))
  for (const raya of new Set([...rayasDe(0, 3), ...rayasDe(1, 3)])) if (raya !== comun) p.enviar({ tipo: 'raya', raya })
  const { quien } = p.vista()
  p.enviar({ tipo: 'raya', raya: comun })
  assert.equal(p.puntuaciones[quien], 2)
})

test('rayas repetidas o que no existen se ignoran', () => {
  const p = jugar(2)
  p.enviar({ tipo: 'raya', raya: 'h0' })
  for (const raya of ['h0', 'h12', 'v12', 'h01', 'x1', 'h-1', '', null, 3, 'constructor']) p.ignora({ tipo: 'raya', raya })
})
