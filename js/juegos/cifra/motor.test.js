import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import { crearAzar } from '../../nucleo/azar.js'
import motor, { evaluar, generar, OPERACIONES, POR_NIVEL, puntosPorCercania, resolver } from './motor.js'

test('500 semillas por nivel: retos en rango, con solución válida y sin ficha igual al objetivo', () => {
  const formas = { 1: 5, 2: 4, 3: 5, 4: 6 }
  for (const nivel of [1, 2, 3, 4]) {
    const { operaciones, min, max, pasos: [desde, hasta] } = POR_NIVEL[nivel]
    for (let semilla = 1; semilla <= 500; semilla++) {
      const { fichas, objetivo, solucion } = generar(nivel, crearAzar(semilla))
      assert.equal(fichas.length, formas[nivel])
      assert.ok(objetivo >= min && objetivo <= max && !fichas.includes(objetivo), `${nivel}/${semilla}: ${objetivo}`)
      assert.ok(solucion.length >= desde && solucion.length <= hasta)
      const hecho = evaluar(fichas, solucion, operaciones)
      assert.equal(hecho.hechos.at(-1).valor, objetivo)
      // La fuerza bruta es cara con 6 fichas: pocas en el nivel 4.
      if (semilla <= (nivel === 4 ? 10 : 40)) {
        const otra = resolver(fichas, objetivo, operaciones)
        assert.equal(evaluar(fichas, otra, operaciones).hechos.at(-1).valor, objetivo)
      }
      if (nivel === 1) assert.ok(fichas.every((f) => f >= 1 && f <= 5))
      if (nivel === 3) assert.ok([25, 50].includes(fichas[4]))
      if (nivel === 4) assert.ok(fichas.slice(4).every((f) => [25, 50, 75, 100].includes(f)))
    }
  }
})

test('evaluar rechaza lo que no vale', () => {
  const fichas = [8, 3, 5, 5]
  assert.equal(evaluar(fichas, [{ a: 0, op: '+', b: 1 }]).hechos[0].valor, 11)
  for (const pasos of [
    [{ a: 0, op: '+', b: 0 }], // la misma ficha dos veces
    [{ a: 0, op: '+', b: 1 }, { a: 0, op: '+', b: 2 }], // ficha ya gastada
    [{ a: 1, op: '-', b: 0 }], // negativo
    [{ a: 2, op: '-', b: 3 }], // cero
    [{ a: 0, op: '/', b: 1 }], // no exacta
    [{ a: 0, op: '^', b: 1 }],
    [{ a: 9, op: '+', b: 1 }],
    [null], 'x', null,
  ]) assert.equal(evaluar(fichas, pasos), null, JSON.stringify(pasos))
  assert.equal(evaluar(fichas, [{ a: 0, op: '-', b: 1 }], ['+']), null, 'operación que no es de su nivel')
})

test('la tabla de puntos, caso por caso', () => {
  const casos = {
    1: [[0, 10], [1, 5], [2, 0]],
    2: [[0, 10], [1, 7], [2, 5], [3, 2], [5, 2], [6, 0]],
    3: [[0, 10], [1, 7], [3, 7], [4, 5], [6, 5], [7, 2], [15, 2], [16, 0]],
    4: [[0, 10], [5, 7], [6, 5], [10, 5], [11, 2], [25, 2], [26, 0]],
  }
  for (const [nivel, lista] of Object.entries(casos)) {
    for (const [d, puntos] of lista) assert.equal(puntosPorCercania(Number(nivel), d), puntos, `nivel ${nivel}, a ${d}`)
  }
})

const retoDe = (partida, id) => partida.estado.retos[id]
const clavar = (partida, id, extra) => partida.enviar({ tipo: 'avanzar', pasos: retoDe(partida, id).solucion }, id, extra)

function sinSoluciones(partida) {
  if (['soluciones', 'fin'].includes(partida.estado.fase)) return
  for (const { id } of partida.jugadores) {
    const vista = partida.vista(id)
    assert.ok(!JSON.stringify(vista).includes('solucion'), 'la solución no se ve hasta las soluciones')
    if (vista.reto) assert.deepEqual(vista.reto.fichas, retoDe(partida, id).fichas, 'solo el reto propio')
  }
  assert.ok(!partida.vista().reto)
}

for (const niveles of [[1], [2, 1, 4], [4, 3, 2, 1, 4, 3, 2, 1, 4, 3]]) {
  test(`partida entera en mesa con ${niveles.length}`, () => {
    const partida = simular(motor, { jugadores: jugadoresDePrueba(niveles), opciones: { rondas: 3 }, modo: 'mesa', semilla: 3 })
    for (let ronda = 1; ronda <= 3; ronda++) {
      for (const [i, { id, nivel }] of partida.jugadores.entries()) {
        assert.equal(partida.estado.fase, 'preparar')
        assert.deepEqual(partida.toca, { id, privado: false })
        assert.equal(partida.vista(id).reto, undefined, 'no ve el reto antes de empezar')
        partida.ignora({ tipo: 'plantarse' }, id)
        sinSoluciones(partida)
        assert.ok(partida.enviar({ tipo: 'comenzar' }, id))
        assert.equal(partida.vista(id).total, POR_NIVEL[nivel].tiempo)
        sinSoluciones(partida)
        if (niveles.length > 1) partida.ignora({ tipo: 'plantarse' }, partida.jugadores[(i + 1) % niveles.length].id)
        if (i % 3 === 0) clavar(partida, id)
        else if (i % 3 === 1) partida.vencer()
        else partida.enviar({ tipo: 'plantarse' }, id)
      }
      assert.equal(partida.estado.fase, 'soluciones')
      assert.equal(partida.toca, null)
      const { resultados } = partida.vista()
      assert.equal(resultados.length, niveles.length)
      assert.ok(resultados.every((r) => r.solucion.at(-1).endsWith(`= ${r.objetivo}`)))
      assert.equal(resultados[0].base, 10)
      partida.enviar({ tipo: 'seguir' })
    }
    assert.ok(partida.terminada)
  })

  test(`partida entera en sala con ${niveles.length}`, () => {
    const partida = simular(motor, { jugadores: jugadoresDePrueba(niveles), opciones: { rondas: 3 }, modo: 'sala', semilla: 5 })
    for (let ronda = 1; ronda <= 3; ronda++) {
      assert.equal(partida.estado.fase, 'juego')
      sinSoluciones(partida)
      partida.ignora({ tipo: 'comenzar' }, 'j1')
      partida.ignora({ tipo: 'plantarse' }, 'nadie')
      partida.ignora({ tipo: 'forzar' }, partida.jugadores.at(-1).id)
      const ids = partida.jugadores.map((j) => j.id).reverse()
      if (ronda === 1) {
        for (const id of ids) { partida.esperar(1000); assert.ok(clavar(partida, id)) }
      } else if (ronda === 2) {
        while (partida.estado.fase === 'juego') partida.vencer()
      } else {
        assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true }))
      }
      assert.equal(partida.estado.fase, 'soluciones')
      if (ronda === 1) {
        // El premio por orden va con la fracción del tiempo de cada uno.
        const { resultados } = partida.vista('j1')
        const orden = Object.entries(partida.estado.entregas).sort(([, p], [, q]) => p.frac - q.frac).map(([id]) => id)
        assert.deepEqual(orden.slice(0, 4).map((id) => resultados.find((r) => r.id === id).extra), [3, 2, 1, 0].slice(0, orden.length))
      }
      partida.ignora({ tipo: 'seguir' }, 'j1')
      partida.enviar({ tipo: 'seguir' }, 'j1', { anfitrion: true })
    }
    assert.ok(partida.terminada)
    assert.ok(Object.values(partida.puntuaciones).every((p) => p >= 10))
  })
}

test('lo más cerca se conserva, se valida lo que manda la vista y sobrevive a JSON', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([3, 3]), modo: 'sala', semilla: 11 })
  const { fichas, objetivo } = retoDe(partida, 'j1')
  partida.ignora({ tipo: 'avanzar', pasos: [{ a: 0, op: '+', b: 0 }] }, 'j1')
  partida.ignora({ tipo: 'avanzar' }, 'j1')
  // Una cuenta que mejora lo más cerca: se queda aunque se borre.
  let paso
  const antes = partida.vista('j1').mejor
  for (let a = 0; a < fichas.length && !paso; a++) {
    for (let b = 0; b < fichas.length && !paso; b++) {
      for (const op of OPERACIONES) {
        const v = a !== b && evaluar(fichas, [{ a, op, b }])?.hechos[0].valor
        if (v && v !== objetivo && Math.abs(v - objetivo) < Math.abs(antes - objetivo)) { paso = { a, op, b, v }; break }
      }
    }
  }
  assert.ok(paso, 'la semilla tiene una cuenta que acerca')
  assert.ok(partida.enviar({ tipo: 'avanzar', pasos: [{ a: paso.a, op: paso.op, b: paso.b }] }, 'j1'))
  assert.ok(partida.enviar({ tipo: 'avanzar', pasos: [] }, 'j1'))
  assert.equal(partida.vista('j1').mejor, paso.v)
  const copia = JSON.parse(JSON.stringify(partida.estado))
  assert.deepEqual(copia, partida.estado)
  assert.ok(partida.enviar({ tipo: 'plantarse' }, 'j1'))
  assert.equal(partida.vista('j1').entrega.valor, paso.v)
  partida.ignora({ tipo: 'avanzar', pasos: [] }, 'j1')
  partida.ignora({ tipo: 'tiempo' })
  partida.esperar(90_001)
  partida.ignora({ tipo: 'avanzar', pasos: retoDe(partida, 'j2').solucion }, 'j2')
})

test('rondas por defecto: 3 en mesa desde 5 jugadores, 5 en lo demás; lo elegido a mano se respeta', () => {
  const rondas = (n, modo) => motor.opcionesPorDefecto({ jugadores: jugadoresDePrueba(n), modo }).rondas
  assert.equal(rondas(4, 'mesa'), 5)
  assert.equal(rondas(5, 'mesa'), 3)
  assert.equal(rondas(10, 'mesa'), 3)
  assert.equal(rondas(10, 'sala'), 5)
  const p = simular(motor, { jugadores: jugadoresDePrueba(6), opciones: { rondas: 8 }, modo: 'mesa', semilla: 4 })
  assert.equal(p.vista().rondas, 8)
})
