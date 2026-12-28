import assert from 'node:assert/strict'
import { test } from 'node:test'
import retos from '../../../datos/patata.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { ACELERA, gracia, MECHAS, VIDAS } from './motor.js'

/** Enciende, pasa `pases` veces y deja que explote. */
function jugarRonda(partida, pases = 2) {
  assert.ok(partida.enviar({ tipo: 'encender' }))
  for (let i = 0; i < pases; i++) {
    leer(partida)
    partida.esperar(500)
    assert.ok(partida.enviar({ tipo: 'paso' }))
  }
  explotar(partida)
}
const leer = (p) => { if (p.estado.fase === 'lectura') assert.ok(p.enviar({ tipo: 'leido' })) }
function explotar(partida) {
  while (partida.estado.fase !== 'explosion') partida.vencer()
}

for (const n of [3, 7, 12]) {
  test(`partida entera con ${n} jugadores de niveles mezclados`, () => {
    const partida = simular(motor, { jugadores: jugadoresDePrueba(n), semilla: n })
    const esperados = Object.fromEntries(partida.jugadores.map((j) => [j.id, 0]))
    let rondas = 0
    let anterior = null
    let sentido = null
    while (!partida.terminada) {
      const { quien, fase, ronda } = partida.vista()
      assert.equal(fase, 'listos')
      assert.equal(ronda, rondas + 1)
      if (anterior) {
        assert.equal(quien, anterior, 'empieza quien perdió')
        assert.equal(partida.vista().sentido, -sentido, 'cambia el sentido')
      }
      sentido = partida.vista().sentido
      jugarRonda(partida, 1 + (rondas % 5))
      anterior = partida.vista().quien
      for (const j of partida.jugadores) if (j.id !== anterior) esperados[j.id]++
      assert.equal(partida.vista().ultima, rondas === 7)
      assert.ok(partida.enviar({ tipo: 'siguiente' }))
      rondas++
    }
    assert.equal(rondas, 8)
    assert.deepEqual(partida.puntuaciones, esperados)
    assert.equal(partida.toca, null)
  })
}

test('la bomba va en corro, en el sentido de la ronda', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([3, 3, 3, 3]) })
  const ids = partida.jugadores.map((j) => j.id)
  partida.enviar({ tipo: 'encender' })
  let i = ids.indexOf(partida.vista().quien)
  for (let k = 0; k < 6; k++) {
    assert.equal(partida.vista().despues, ids[(i + 1) % 4])
    partida.enviar({ tipo: 'paso' })
    i = (i + 1) % 4
    assert.equal(partida.vista().quien, ids[i])
  }
})

test('a cada uno le toca un reto de su nivel, y el mismo toda la ronda', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4, 4, 1]), semilla: 3 })
  const vistos = {}
  partida.enviar({ tipo: 'encender' })
  for (let k = 0; k < 12; k++) {
    leer(partida)
    const { quien, reto } = partida.vista()
    const { nivel } = partida.jugadores.find((j) => j.id === quien)
    assert.ok(retos[nivel].includes(reto), `${reto} no es del nivel ${nivel}`)
    vistos[quien] ??= reto
    assert.equal(reto, vistos[quien])
    partida.enviar({ tipo: 'paso' })
  }
  assert.equal(new Set(Object.values(vistos)).size, 6, 'no se repiten en la ronda')
})

test('nivel 1: se lee antes, con la mecha parada, y luego al menos 4 s', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([1, 1, 1]), opciones: { mecha: 'corta' } })
  p.enviar({ tipo: 'encender' })
  assert.equal(p.vista().fase, 'lectura')
  assert.equal(p.vista().enVozAlta, true)
  const resta = p.estado.mecha.resta
  p.ignora({ tipo: 'paso' })
  p.ignora({ tipo: 'explotar' })
  p.esperar(19_000)
  assert.ok(p.enviar({ tipo: 'leido' }))
  assert.equal(p.estado.mecha.explotaEn - p.ahora, resta, 'la lectura no ha gastado mecha')
  p.esperar(resta - 1000) // pasa con 1 s: el siguiente tiene su margen entero
  p.enviar({ tipo: 'paso' })
  assert.equal(p.vista().fase, 'lectura')
  p.enviar({ tipo: 'leido' })
  assert.equal(p.estado.mecha.explotaEn - p.ahora, gracia(1))
})

test('el plazo de la lectura la cierra si la vista no avisa', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([1, 1, 1]) })
  p.enviar({ tipo: 'encender' })
  p.vencer()
  assert.equal(p.vista().fase, 'turno')
})

for (const [nivel, ms] of [[2, 4000], [3, 1500], [4, 1500]]) {
  test(`nadie de nivel ${nivel} explota en sus primeros ${ms} ms`, () => {
    const p = simular(motor, { jugadores: jugadoresDePrueba([nivel, nivel, nivel]) })
    p.enviar({ tipo: 'encender' })
    p.esperar(p.estado.mecha.explotaEn - p.ahora - 1)
    assert.ok(p.enviar({ tipo: 'paso' }))
    assert.equal(p.estado.mecha.explotaEn - p.ahora, ms)
    p.esperar(ms - 1)
    p.ignora({ tipo: 'explotar' })
    p.esperar(1)
    assert.ok(p.enviar({ tipo: 'paso' }), 'pasar tarde')
    assert.equal(p.vista().fase, 'explosion', 'explota a quien la tenía')
  })
}

for (const [mecha, [min, max]] of Object.entries(MECHAS)) {
  test(`mecha ${mecha}: dura entre ${min} y ${max} s y acelera al final`, () => {
    for (let semilla = 1; semilla <= 60; semilla++) {
      const p = simular(motor, { jugadores: jugadoresDePrueba([3, 3, 3]), opciones: { mecha }, semilla })
      p.enviar({ tipo: 'encender' })
      const inicio = p.ahora
      const { explotaEn, acelera } = p.estado.mecha
      assert.ok(explotaEn - inicio >= min * 1000 && explotaEn - inicio <= max * 1000)
      assert.ok(acelera >= ACELERA[0] * 1000 && acelera <= ACELERA[1] * 1000)
      p.ignora({ tipo: 'acelerar' })
      p.vencer()
      assert.equal(p.vista().rapido, true)
      assert.equal(p.ahora, explotaEn - acelera)
      p.vencer()
      assert.equal(p.ahora, explotaEn)
      assert.equal(p.vista().fase, 'explosion')
    }
  })
}

test('la vista no dice cuánto queda de mecha', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4]), semilla: 9 })
  p.enviar({ tipo: 'encender' })
  for (let k = 0; k < 4; k++) {
    for (const id of [null, 'j1', 'j2']) {
      const texto = JSON.stringify(p.vista(id))
      for (const secreto of ['mecha', 'explotaEn', 'resta', 'acelera']) assert.ok(!texto.includes(secreto), secreto)
      for (const v of Object.values(p.estado.mecha)) if (v) assert.ok(!texto.includes(String(v)), `sale ${v}`)
    }
    leer(p)
    p.enviar({ tipo: 'paso' })
  }
})

test('anular repite la ronda sin contar: empieza el mismo y en el mismo sentido', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([3, 4, 2]), semilla: 4 })
  const { quien, sentido } = p.vista()
  jugarRonda(p, 1)
  assert.ok(p.enviar({ tipo: 'anular' }))
  const v = p.vista()
  assert.deepEqual([v.fase, v.quien, v.sentido, v.ronda, v.repetida], ['listos', quien, sentido, 1, true])
  assert.deepEqual(Object.values(v.puntos), [0, 0, 0])
  jugarRonda(p, 1)
  p.enviar({ tipo: 'siguiente' })
  assert.equal(p.vista().repetida, false)
})

test('acciones fuera de fase o desconocidas, ignoradas', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([3, 3, 3]) })
  for (const tipo of ['paso', 'explotar', 'acelerar', 'siguiente', 'anular', 'leido', 'destapar', 'nada']) p.ignora({ tipo })
  p.enviar({ tipo: 'encender' })
  for (const tipo of ['encender', 'siguiente', 'anular', 'leido', 'explotar']) p.ignora({ tipo })
  explotar(p)
  for (const tipo of ['encender', 'paso', 'explotar', 'acelerar']) p.ignora({ tipo })
})

for (const n of [3, 12]) {
  test(`eliminación con ${n} jugadores: tres vidas y gana el último`, () => {
    const p = simular(motor, { jugadores: jugadoresDePrueba(n), opciones: { eliminacion: true }, semilla: n })
    const caidas = []
    while (!p.terminada) {
      const antes = p.vista()
      assert.equal(antes.rondas, null)
      assert.ok(antes.vivos.includes(antes.quien), 'no empieza un eliminado')
      p.enviar({ tipo: 'encender' })
      for (let k = 0; k < n + 2; k++) {
        leer(p)
        assert.ok(antes.vivos.includes(p.vista().quien), 'no le llega a un eliminado')
        p.enviar({ tipo: 'paso' })
      }
      explotar(p)
      const { quien } = p.vista()
      p.enviar({ tipo: 'siguiente' })
      if (p.estado.vidas[quien] === 0) caidas.push(quien)
    }
    assert.equal(caidas.length, n - 1)
    const vivos = p.jugadores.filter((j) => p.estado.vidas[j.id] > 0)
    assert.equal(vivos.length, 1)
    const puntos = p.puntuaciones
    const orden = [...caidas, vivos[0].id]
    orden.slice(1).forEach((id, i) => assert.ok(puntos[id] > puntos[orden[i]], 'quien aguanta más, más puntos'))
    assert.ok(Object.values(p.estado.vidas).every((v) => v >= 0 && v <= VIDAS))
  })
}

test('el estado sobrevive a JSON a mitad de partida y la partida sigue', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([2, 3, 4]), semilla: 11 })
  jugarRonda(p, 3)
  p.enviar({ tipo: 'siguiente' })
  p.enviar({ tipo: 'encender' })
  const copia = JSON.parse(JSON.stringify(p.estado))
  assert.deepEqual(copia, p.estado)
  const ctx = { ahora: p.ahora, azar: null, elegir: null }
  assert.equal(motor.aplicar(copia, { tipo: 'paso' }, ctx).fase, 'turno')
})

test('vidas por defecto: 3 hasta 6 jugadores, 2 desde 7; lo elegido a mano se respeta', () => {
  const vidas = (n) => motor.opcionesPorDefecto({ jugadores: jugadoresDePrueba(n), modo: 'mesa' }).vidas
  assert.equal(vidas(6), 3)
  assert.equal(vidas(7), 2)
  assert.equal(vidas(12), 2)
  for (const [n, elegidas] of [[12, 3], [4, 1]]) {
    const p = simular(motor, { jugadores: jugadoresDePrueba(n), opciones: { eliminacion: true, vidas: elegidas }, semilla: n })
    assert.ok(Object.values(p.estado.vidas).every((v) => v === elegidas))
  }
  const p = simular(motor, { jugadores: jugadoresDePrueba(9), opciones: { ...motor.opcionesPorDefecto({ jugadores: jugadoresDePrueba(9) }), eliminacion: true }, semilla: 2 })
  assert.ok(Object.values(p.estado.vidas).every((v) => v === 2))
})
