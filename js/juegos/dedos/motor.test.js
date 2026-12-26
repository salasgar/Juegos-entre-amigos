import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crearAzar } from '../../nucleo/azar.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, {
  afirmacion, CLASE, conVentaja, GRUPOS, instanteBueno, juzgar, nivelDeBarra, PRUEBAS, sortear,
} from './motor.js'

const nueva = (niveles = [4, 1, 2], opciones = {}, semilla = 1) =>
  simular(motor, { jugadores: jugadoresDePrueba(niveles), opciones, semilla })

/** Toques inventados para la prueba en curso: cada jugador `i` lo hace un poco peor que el anterior. */
function toquesDe(partida) {
  const { prueba, params } = partida.estado
  return Object.fromEntries(partida.jugadores.map(({ id }, i) => {
    switch (CLASE[prueba]) {
      case 'reaccion': return [id, [instanteBueno(prueba, params) + 200 + i * 100]]
      case 'toques': return [id, Array.from({ length: 20 - i }, (_, k) => k * 200)]
      default: return [id, [prueba === 'cuenta' ? 5000 + (i + 1) * 100 : params.total - (i + 1) * 100]]
    }
  }))
}

function jugarRonda(partida, toques) {
  if (partida.estado.fase === 'anuncio') partida.vencer()
  assert.equal(partida.estado.fase, 'juego')
  partida.enviar({ tipo: 'medido', ronda: partida.estado.ronda, toques: toques ?? toquesDe(partida) })
  assert.equal(partida.estado.fase, 'resultado')
}

/** Juega hasta que la prueba en curso sea `cual`, cambiando de semilla si hace falta. */
function hasta(cual, niveles, opciones = {}) {
  const partida = nueva(niveles, { rondas: 12, ...opciones })
  while (partida.estado.prueba !== cual) {
    jugarRonda(partida)
    partida.enviar({ tipo: 'siguiente' })
  }
  partida.vencer()
  return partida
}

const fila = (partida, id) => partida.estado.resultado.filas.find((f) => f.id === id)

for (const niveles of [[1, 4], [4, 1, 2], [1, 2, 3, 4, 1], [1, 1, 2, 3, 4, 4]]) {
  test(`partida entera con ${niveles.length} jugadores (niveles ${niveles})`, () => {
    const partida = nueva(niveles)
    const vistas = []
    for (let r = 1; r <= 8; r++) {
      assert.equal(partida.estado.ronda, r)
      vistas.push(partida.estado.prueba)
      jugarRonda(partida)
      partida.enviar({ tipo: 'siguiente' })
    }
    assert.ok(partida.terminada)
    const disponibles = niveles.length === 6 ? 5 : 6
    assert.equal(new Set(vistas.slice(0, disponibles)).size, disponibles, 'salen todas antes de repetir')
    assert.equal(vistas.includes('suelta'), niveles.length <= 5)
    vistas.forEach((p, i) => assert.notEqual(p, vistas[i - 1], 'nunca dos veces seguidas'))
    const total = Object.values(partida.puntuaciones).reduce((a, b) => a + b, 0)
    assert.ok(total > 0 && total <= 8 * 6 * 3)
  })
}

test('las rondas se pueden cambiar', () => {
  const partida = nueva([4, 4], { rondas: 5 })
  for (let r = 0; r < 5; r++) {
    jugarRonda(partida)
    partida.enviar({ tipo: 'siguiente' })
  }
  assert.ok(partida.terminada)
})

test('acciones fuera de fase, adelantadas o con datos raros: se ignoran', () => {
  const partida = nueva()
  partida.ignora({ tipo: 'medido', ronda: 1, toques: {} })
  partida.ignora({ tipo: 'siguiente' })
  partida.ignora({ tipo: 'listo' }) // antes de tiempo
  partida.ignora({ tipo: 'anular' })
  partida.vencer()
  partida.ignora({ tipo: 'listo' })
  partida.ignora({ tipo: 'anular' }) // antes de tiempo
  partida.ignora({ tipo: 'medido', ronda: 7, toques: {} })
  partida.ignora({ tipo: 'medido', ronda: 1 })
  partida.ignora({ tipo: 'medido', ronda: 1, toques: [1] })
  partida.ignora({ tipo: 'votar' }, 'j2')
  // Tiempos disparatados y jugadores que no existen no estropean nada.
  partida.enviar({ tipo: 'medido', ronda: 1, toques: { j1: 'x', j2: [null, -5, NaN], otro: [10] } })
  assert.equal(partida.estado.resultado.filas.length, 3)
  partida.ignora({ tipo: 'medido', ronda: 1, toques: {} })
})

test('si nunca llega lo medido, la prueba se repite', () => {
  const partida = nueva()
  const { prueba } = partida.estado
  partida.vencer()
  partida.vencer()
  assert.equal(partida.estado.fase, 'anuncio')
  assert.equal(partida.estado.prueba, prueba)
  assert.equal(partida.estado.ronda, 1)
})

test('las vistas no enseñan los parámetros fuera del momento de jugar', () => {
  const partida = nueva([4, 1, 2, 3], { rondas: 12 })
  for (let r = 0; r < 12; r++) {
    for (const id of [null, 'j1']) {
      assert.equal(partida.vista(id).params, null)
      for (const secreto of ['espera', 'secuencia', 'inicios', 'curva', 'zonas', 'buena', 'bolsa']) {
        assert.ok(!JSON.stringify(partida.vista(id)).includes(`"${secreto}"`), secreto)
      }
    }
    jugarRonda(partida)
    assert.equal(partida.vista().params, null)
    partida.enviar({ tipo: 'siguiente' })
  }
})

test('el estado sobrevive a JSON a mitad de partida', () => {
  const partida = nueva([1, 4, 2])
  jugarRonda(partida)
  partida.enviar({ tipo: 'siguiente' })
  partida.vencer()
  const copia = JSON.parse(JSON.stringify(partida.estado))
  assert.deepEqual(copia, partida.estado)
  const despues = motor.aplicar(copia, { tipo: 'medido', ronda: 2, toques: {} }, { ahora: partida.ahora })
  assert.equal(despues.fase, 'resultado')
})

test('semáforo: tocar en rojo elimina y la ventaja se resta solo a peques y niños', () => {
  const partida = hasta('semaforo', [4, 1, 2, 3])
  const { espera } = partida.estado.params
  assert.ok(espera >= 2000 && espera <= 6000)
  jugarRonda(partida, { j1: [espera + 300], j2: [espera + 500], j3: [espera + 430], j4: [espera - 1] })
  assert.deepEqual(partida.estado.resultado.filas.map((f) => [f.id, f.puesto, f.puntos, f.valor]), [
    ['j2', 1, 3, 250], ['j1', 2, 2, 300], ['j3', 3, 1, 310], ['j4', null, 0, null],
  ])
  assert.equal(fila(partida, 'j2').dato, 500)
  assert.equal(fila(partida, 'j2').ventaja, 250)
  assert.equal(fila(partida, 'j3').ventaja, 120)
  assert.equal(fila(partida, 'j1').ventaja, null)
  assert.equal(fila(partida, 'j4').estado, 'antes')
  assert.deepEqual(partida.estado.resultado.ganadores, ['j2'])
})

test('sin ventaja por edad manda el dato real; quien no toca no puntúa; los empates comparten puesto', () => {
  const partida = hasta('semaforo', [4, 1, 3], { ventaja: false })
  const antes = { ...partida.estado.puntos }
  const { espera } = partida.estado.params
  jugarRonda(partida, { j1: [espera + 300], j2: [espera + 300] })
  assert.deepEqual(partida.estado.resultado.filas.map((f) => [f.puesto, f.puntos]), [[1, 3], [1, 3], [null, 0]])
  assert.equal(fila(partida, 'j2').ventaja, null)
  assert.equal(fila(partida, 'j3').estado, 'sin')
  assert.equal(partida.estado.puntos.j1 - antes.j1, 3)
  assert.deepEqual(partida.estado.resultado.ganadores, ['j1', 'j2'])
})

test('cuenta a ciegas: gana el menor error, multiplicado por la ventaja', () => {
  const partida = hasta('cuenta', [4, 1, 2])
  jugarRonda(partida, { j1: [5200], j2: [4700], j3: [5300] })
  // Errores 200, 300 y 300; con ventaja, 200, 180 y 240.
  assert.deepEqual(partida.estado.resultado.filas.map((f) => [f.id, f.valor]), [['j2', 180], ['j1', 200], ['j3', 240]])
  assert.equal(fila(partida, 'j2').dato, 300)
})

test('machaca: cuentan los toques de los 5 s, multiplicados por la ventaja', () => {
  const partida = hasta('machaca', [4, 1, 2, 3])
  const toques = (n) => Array.from({ length: n }, (_, i) => i * 100)
  jugarRonda(partida, { j1: [...toques(30), 5001, 6000], j2: toques(20), j3: toques(23), j4: [] })
  assert.deepEqual(partida.estado.resultado.filas.map((f) => [f.id, f.dato, f.valor, f.puesto]), [
    ['j2', 20, 32, 1], ['j1', 30, 30, 2], ['j3', 23, 28.75, 3], ['j4', 0, null, null],
  ])
})

test('suelta a tiempo: rebosar elimina y gana quien más apura', () => {
  const partida = hasta('suelta', [4, 1, 4])
  const { total, curva } = partida.estado.params
  assert.equal(curva.at(-1).t, total)
  assert.equal(curva.at(-1).v, 1)
  assert.equal(nivelDeBarra(curva, 0), 0)
  assert.equal(nivelDeBarra(curva, total + 1), 1)
  for (let t = 100; t <= total; t += 100) assert.ok(nivelDeBarra(curva, t) > nivelDeBarra(curva, t - 100), 'la barra siempre sube')
  jugarRonda(partida, { j1: [total - 300], j2: [total - 400], j3: [total] })
  assert.deepEqual(partida.estado.resultado.filas.map((f) => [f.id, f.dato, f.valor, f.estado]), [
    ['j2', 400, 240, 'ok'], ['j1', 300, 300, 'ok'], ['j3', null, null, 'rebosa'],
  ])
})

test('el intruso: solo la última es del grupo anunciado', () => {
  for (let semilla = 0; semilla < 200; semilla++) {
    for (const grupo of Object.keys(GRUPOS)) {
      const p = sortear({ prueba: 'intruso', params: { grupo }, jugadores: [] }, crearAzar(semilla))
      assert.equal(p.buena, p.secuencia.length - 1)
      assert.ok(p.secuencia.length >= 3)
      p.secuencia.forEach((e, i) => assert.equal(GRUPOS[grupo].includes(e), i === p.buena))
      assert.equal(p.inicios.length, p.secuencia.length)
      p.inicios.forEach((t, i) => i && assert.ok(t > p.inicios[i - 1]))
    }
  }
})

test('el intruso: tocar antes de la buena elimina', () => {
  const partida = hasta('intruso', [4, 4])
  const bueno = instanteBueno('intruso', partida.estado.params)
  jugarRonda(partida, { j1: [bueno - 100], j2: [bueno + 700] })
  assert.equal(fila(partida, 'j1').estado, 'antes')
  assert.equal(fila(partida, 'j2').dato, 700)
})

test('¿Verdad?: afirmaciones del nivel de cada uno, falsas hasta que todas son verdad a la vez', () => {
  const calcular = (f) => {
    if (f.dibujos) return [...f.dibujos].length
    const [a, op, b] = f.texto.split(' ')
    return op === '+' ? +a + +b : op === '−' ? a - b : a * b
  }
  for (let semilla = 0; semilla < 300; semilla++) {
    const jugadores = jugadoresDePrueba([1, 2, 3, 4])
    const p = sortear({ prueba: 'verdad', params: null, jugadores }, crearAzar(semilla))
    assert.equal(p.inicios.length, p.buena + 1)
    for (const { id, nivel } of jugadores) {
      const lista = p.zonas[id]
      assert.equal(lista.length, p.buena + 1)
      lista.forEach((f, i) => {
        assert.equal(calcular(f) === f.resultado, i === p.buena, JSON.stringify(f))
        assert.equal(f.cierta, i === p.buena)
        assert.ok(f.resultado > 0 && Number.isInteger(f.resultado))
        assert.equal(Boolean(f.dibujos), nivel === 1)
        if (nivel === 3) assert.match(f.texto, /^[3-9] × [3-9]$/)
        if (nivel === 4) assert.match(f.texto, /^\d\d × \d$/)
        if (i) assert.notDeepEqual(f, lista[i - 1])
      })
    }
  }
  assert.ok(afirmacion(2, true, crearAzar(3)).texto)
})

test('juzgar y ventajas, caso por caso', () => {
  assert.deepEqual(juzgar('semaforo', { espera: 2000 }, [2000]), { estado: 'ok', dato: 0 })
  assert.deepEqual(juzgar('semaforo', { espera: 2000 }, []), { estado: 'sin', dato: null })
  assert.deepEqual(juzgar('cuenta', { total: 5000 }, []), { estado: 'sin', dato: null })
  assert.deepEqual(juzgar('suelta', { total: 6000 }, []), { estado: 'rebosa', dato: null })
  // Se comparan las centésimas que se enseñan, no los milisegundos.
  assert.deepEqual(juzgar('cuenta', { total: 5000 }, [5846]), juzgar('cuenta', { total: 5000 }, [4154]))
  assert.deepEqual(conVentaja('reaccion', 400, 1, true), { valor: 150, ventaja: 250 })
  assert.deepEqual(conVentaja('reaccion', 400, 2, true), { valor: 280, ventaja: 120 })
  assert.deepEqual(conVentaja('toques', 10, 1, true), { valor: 16, ventaja: 1.6 })
  assert.deepEqual(conVentaja('toques', 10, 2, true), { valor: 12.5, ventaja: 1.25 })
  assert.deepEqual(conVentaja('error', 500, 1, true), { valor: 300, ventaja: 0.6 })
  assert.deepEqual(conVentaja('error', 500, 2, true), { valor: 400, ventaja: 0.8 })
  for (const nivel of [3, 4]) assert.deepEqual(conVentaja('reaccion', 400, nivel, true), { valor: 400, ventaja: null })
  assert.deepEqual(conVentaja('toques', 10, 1, false), { valor: 10, ventaja: null })
  assert.equal(PRUEBAS.length, 6)
})
