import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { caida, campamentosDe, crearMotor, dificultad, TIEMPO, TIEMPO_GRUPO, VUELTAS_MAXIMAS } from './motor.js'

// Banco falso: en cada nivel, 4 preguntas de cada dificultad. La correcta, siempre la primera.
const falso = {
  mundo: Object.fromEntries([1, 2, 3, 4].map((n) => [n, [1, 2, 3].flatMap((d) => Array.from({ length: 4 }, (_, i) => ({
    p: `n${n} d${d} ${i}`, o: ['bien', 'mal1', 'mal2', 'mal3'], d, e: 'Porque sí.',
  })))])),
}
const prueba = crearMotor(falso)

const nueva = (niveles, { modo = 'mesa', opciones = {}, semilla = 1 } = {}) =>
  simular(prueba, { jugadores: jugadoresDePrueba(niveles), modo, opciones, semilla })

const quien = (p) => p.vista().quien
const opcionBuena = (p) => p.estado.pregunta.correcta
const opcionMala = (p) => [0, 1, 2, 3].find((i) => i !== p.estado.pregunta.correcta && !p.estado.ocultas.includes(i))

/** Empieza el turno de quien toque y llega hasta la pregunta. */
function empezar(p) {
  assert.ok(p.enviar({ tipo: 'empezar' }, quien(p), { anfitrion: p.estado.modo === 'mesa' }))
  if (p.estado.fase === 'lectura') assert.ok(p.enviar({ tipo: 'leido' }, quien(p)))
  assert.equal(p.estado.fase, 'pregunta')
}

/** Juega un turno entero: `bien` = acierta. */
function turno(p, bien = true) {
  empezar(p)
  p.enviar({ tipo: 'responder', i: bien ? opcionBuena(p) : opcionMala(p) }, quien(p))
  assert.equal(p.estado.fase, 'respuesta')
  p.enviar({ tipo: 'seguir' }, null, { anfitrion: true })
}

const jugarEntera = (p, acierta) => {
  let vueltasSeguridad = 0
  while (!p.estado.acabada) {
    assert.ok(vueltasSeguridad++ < 200, 'no acaba')
    turno(p, acierta(quien(p)))
  }
  assert.ok(p.enviar({ tipo: 'clasificacion' }, null, { anfitrion: true }))
  assert.ok(p.terminada)
}

test('campamentos, caída y dificultad', () => {
  assert.deepEqual(campamentosDe(10), [3, 6])
  assert.deepEqual(campamentosDe(7), [2, 4])
  assert.deepEqual([0, 2, 3, 5, 6, 9].map((h) => caida(h, 10)), [0, 0, 3, 3, 6, 6])
  assert.deepEqual([1, 2, 4, 6].map((h) => caida(h, 7)), [0, 2, 4, 4])
  assert.deepEqual([0, 2, 3, 5, 6, 9].map((h) => dificultad(h, 10)), [1, 1, 2, 2, 3, 3])
  assert.deepEqual([0, 1, 2, 3, 4, 6].map((h) => dificultad(h, 7)), [1, 1, 2, 2, 3, 3])
})

test('7 alturas por defecto con más de 5 jugadores', () => {
  assert.equal(nueva(5).estado.alturas, 10)
  assert.equal(nueva(6).estado.alturas, 7)
  assert.equal(nueva(8, { opciones: { alturas: 10 } }).estado.alturas, 10)
})

test('partida entera de 1 jugador que no falla: llega a la cumbre y puntúa', () => {
  const p = nueva([4])
  jugarEntera(p, () => true)
  assert.equal(p.estado.altura.j1, 10)
  assert.equal(p.puntuaciones.j1, 100 + 3 * 2 + 3)
})

test('partidas enteras de 8 jugadores con niveles mezclados, en los dos modos y varias semillas', () => {
  for (const modo of ['mesa', 'sala']) {
    for (let semilla = 1; semilla <= 6; semilla++) {
      const p = nueva([1, 2, 3, 4, 1, 2, 3, 4], { modo, semilla })
      let n = 0
      jugarEntera(p, () => (n++ * semilla) % 3 !== 0)
      for (const id of p.estado.ids) {
        assert.ok(p.estado.altura[id] >= 0 && p.estado.altura[id] <= 7)
        assert.ok(p.estado.cuerdas[id] >= 0 && p.estado.cuerdas[id] <= 2)
      }
    }
  }
})

test('cada uno recibe preguntas de su nivel, con la dificultad de su altura', () => {
  const p = nueva([1, 4])
  for (let i = 0; i < 20 && !p.estado.acabada; i++) {
    const id = quien(p)
    const h = p.estado.altura[id]
    empezar(p)
    assert.equal(p.estado.pregunta.nivel, p.estado.niveles[id])
    assert.equal(p.estado.pregunta.d, dificultad(h, 10))
    p.enviar({ tipo: 'responder', i: opcionBuena(p) }, id)
    p.enviar({ tipo: 'seguir' }, null, { anfitrion: true })
  }
})

test('el nivel 1 oye antes de que corra el tiempo y tiene 45 s; los demás, 30', () => {
  const p = nueva([1, 3])
  p.enviar({ tipo: 'empezar' }, 'j1')
  assert.equal(p.estado.fase, 'lectura')
  p.ignora({ tipo: 'responder', i: 0 }, 'j1')
  assert.equal(p.enviar({ tipo: 'leido' }, 'j2', { anfitrion: false }), false)
  p.esperar(5000)
  assert.ok(p.enviar({ tipo: 'leido' }, 'j1'))
  assert.equal(p.estado.plazo.fin, p.ahora + TIEMPO.peque)
  p.enviar({ tipo: 'responder', i: opcionBuena(p) }, 'j1')
  p.enviar({ tipo: 'seguir' }, null, { anfitrion: true })
  p.enviar({ tipo: 'empezar' }, 'j2')
  assert.equal(p.estado.fase, 'pregunta')
  assert.equal(p.estado.plazo.total, TIEMPO.resto)
})

test('si nadie avisa de que ya está leída, el plazo de seguridad pone en marcha el tiempo', () => {
  const p = nueva([1])
  p.enviar({ tipo: 'empezar' }, 'j1')
  p.vencer()
  assert.equal(p.estado.fase, 'pregunta')
})

test('fallar o quedarse sin tiempo cuesta una cuerda y se cae al campamento; sin cuerdas se queda fuera', () => {
  const p = nueva([4])
  for (let i = 0; i < 4; i++) turno(p) // altura 4
  assert.equal(p.estado.altura.j1, 4)
  empezar(p)
  p.ignora({ tipo: 'tiempo' }, null)
  p.vencer()
  assert.equal(p.estado.ultima.como, 'tiempo')
  assert.equal(p.estado.altura.j1, 3)
  assert.equal(p.estado.cuerdas.j1, 1)
  p.enviar({ tipo: 'seguir' }, null, { anfitrion: true })
  turno(p, false)
  assert.equal(p.estado.altura.j1, 3)
  assert.equal(p.estado.cuerdas.j1, 0)
  assert.ok(p.estado.acabada)
  assert.equal(p.puntuaciones.j1, 30 + 0 + 3)
})

test('quien se queda sin cuerdas no vuelve a jugar', () => {
  const p = nueva([4, 4])
  turno(p, false)
  turno(p, true)
  turno(p, false)
  for (let i = 0; i < 3; i++) {
    assert.equal(quien(p), 'j2')
    turno(p)
  }
})

test(`la partida acaba tras ${VUELTAS_MAXIMAS} vueltas`, () => {
  const p = nueva([4, 4])
  let turnos = 0
  while (!p.estado.acabada) {
    assert.ok(p.enviar({ tipo: 'forzar' }, null, { anfitrion: true }))
    turnos++
  }
  assert.equal(turnos, VUELTAS_MAXIMAS * 2)
  assert.equal(p.estado.vuelta, VUELTAS_MAXIMAS)
})

test('comodín Mitad: quita dos falsas, no se repite y no se puede contestar lo quitado', () => {
  const p = nueva([4])
  empezar(p)
  assert.ok(p.enviar({ tipo: 'comodin', cual: 'mitad' }, 'j1'))
  assert.equal(p.estado.ocultas.length, 2)
  assert.ok(!p.estado.ocultas.includes(p.estado.pregunta.correcta))
  p.ignora({ tipo: 'comodin', cual: 'mitad' }, 'j1')
  p.ignora({ tipo: 'responder', i: p.estado.ocultas[0] }, 'j1')
  p.ignora({ tipo: 'comodin', cual: 'otra' }, 'j1')
})

test('comodín Cambio: otra pregunta de la misma dificultad', () => {
  const p = nueva([3])
  empezar(p)
  const antes = p.estado.pregunta
  p.enviar({ tipo: 'comodin', cual: 'cambio' }, 'j1')
  assert.notEqual(p.estado.pregunta.p, antes.p)
  assert.equal(p.estado.pregunta.d, antes.d)
  assert.equal(p.estado.fase, 'pregunta')
  p.ignora({ tipo: 'comodin', cual: 'cambio' }, 'j1')
})

test('comodín Cambio de un peque: la nueva también se lee', () => {
  const p = nueva([1])
  empezar(p)
  p.enviar({ tipo: 'comodin', cual: 'cambio' }, 'j1')
  assert.equal(p.estado.fase, 'lectura')
})

test('El grupo en sala: votan los demás, porcentajes, el tiempo se para y se cierra solo', () => {
  const p = nueva([4, 2, 1, 3], { modo: 'sala' })
  empezar(p)
  p.esperar(10_000)
  assert.ok(p.enviar({ tipo: 'comodin', cual: 'grupo' }, 'j1'))
  assert.equal(p.estado.fase, 'grupo')
  assert.equal(p.estado.plazo.total, TIEMPO_GRUPO)
  p.ignora({ tipo: 'votar', i: 0 }, 'j1')
  p.ignora({ tipo: 'seguir' }, 'j1')
  p.ignora({ tipo: 'votar', i: 9 }, 'j2')
  p.esperar(5000)
  assert.ok(p.enviar({ tipo: 'votar', i: 1 }, 'j4'))
  p.ignora({ tipo: 'votar', i: 1 }, 'j4')
  assert.ok(p.enviar({ tipo: 'votar', i: 2 }, 'j4')) // puede cambiar
  p.enviar({ tipo: 'votar', i: 2 }, 'j2')
  p.enviar({ tipo: 'votar', i: 0 }, 'j3')
  assert.equal(p.estado.fase, 'pregunta')
  assert.deepEqual(p.estado.porcentajes, [33, 0, 67, 0])
  assert.equal(p.estado.plazo.fin - p.ahora, TIEMPO.resto - 10_000)
})

test('El grupo en sala se cierra con el plazo o con forzar (solo el anfitrión)', () => {
  for (const cerrar of ['vencer', 'forzar']) {
    const p = nueva([4, 4, 4], { modo: 'sala' })
    empezar(p)
    p.enviar({ tipo: 'comodin', cual: 'grupo' }, 'j1')
    p.ignora({ tipo: 'forzar' }, 'j2')
    if (cerrar === 'vencer') p.vencer()
    else assert.ok(p.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true }))
    assert.equal(p.estado.fase, 'pregunta')
    assert.equal(p.estado.porcentajes, null, 'sin votos no hay porcentajes (no «0 %» en todas)')
  }
})

test('«Mitad» después de El grupo no borra lo que opinó el grupo', () => {
  const p = nueva([4, 4, 4], { modo: 'sala' })
  empezar(p)
  p.enviar({ tipo: 'comodin', cual: 'grupo' }, 'j1')
  p.enviar({ tipo: 'votar', i: 1 }, 'j2')
  p.enviar({ tipo: 'votar', i: 1 }, 'j3')
  assert.deepEqual(p.estado.porcentajes, [0, 100, 0, 0])
  assert.ok(p.enviar({ tipo: 'comodin', cual: 'mitad' }, 'j1'))
  assert.equal(p.estado.ocultas.length, 2)
  assert.deepEqual(p.estado.porcentajes, [0, 100, 0, 0])
})

test('El grupo en mesa: se sigue con un botón, sin porcentajes ni plazo', () => {
  const p = nueva([4, 2])
  empezar(p)
  p.enviar({ tipo: 'comodin', cual: 'grupo' }, 'j1')
  assert.equal(p.estado.fase, 'grupo')
  assert.equal(prueba.plazo(p.estado), null)
  assert.ok(p.enviar({ tipo: 'seguir' }, 'j1'))
  assert.equal(p.estado.fase, 'pregunta')
  assert.equal(p.estado.porcentajes, null)
})

test('El grupo en sala, jugando solo, no se puede usar', () => {
  const p = nueva([4], { modo: 'sala' })
  empezar(p)
  p.ignora({ tipo: 'comodin', cual: 'grupo' }, 'j1')
})

test('acciones fuera de fase o de otro jugador, ignoradas', () => {
  const p = nueva([4, 2], { modo: 'sala' })
  p.ignora({ tipo: 'responder', i: 0 }, 'j1')
  p.ignora({ tipo: 'seguir' }, 'j1')
  p.ignora({ tipo: 'clasificacion' }, 'j1')
  p.ignora({ tipo: 'empezar' }, 'j2')
  p.enviar({ tipo: 'empezar' }, 'j1')
  p.ignora({ tipo: 'empezar' }, 'j1')
  p.ignora({ tipo: 'responder', i: 0 }, 'j2')
  p.ignora({ tipo: 'comodin', cual: 'mitad' }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.ignora({ tipo: 'responder', i: '0' }, 'j1')
  p.enviar({ tipo: 'responder', i: 0 }, 'j1')
  p.ignora({ tipo: 'seguir' }, 'j2')
})

test('forzar salta el turno de quien no está, sin quitarle nada, en montaña, lectura y pregunta', () => {
  const p = nueva([1, 4, 4], { modo: 'sala' })
  assert.ok(p.enviar({ tipo: 'forzar' }, 'j2', { anfitrion: true }))
  assert.equal(quien(p), 'j2')
  p.enviar({ tipo: 'empezar' }, 'j2')
  assert.ok(p.enviar({ tipo: 'forzar' }, 'j2', { anfitrion: true }))
  assert.equal(quien(p), 'j3')
  p.enviar({ tipo: 'forzar' }, 'j2', { anfitrion: true })
  p.enviar({ tipo: 'empezar' }, 'j1')
  assert.equal(p.estado.fase, 'lectura')
  assert.ok(p.enviar({ tipo: 'forzar' }, 'j2', { anfitrion: true }))
  assert.equal(p.estado.cuerdas.j1, 2)
})

test('las vistas no enseñan la respuesta antes de tiempo ni los votos ajenos', () => {
  const p = nueva([4, 2, 3], { modo: 'sala' })
  const sinRespuesta = () => {
    for (const id of [null, 'j1', 'j2', 'j3']) {
      const texto = JSON.stringify(p.vista(id))
      assert.ok(!texto.includes('"correcta"'), texto)
      assert.ok(!texto.includes('Porque sí.'))
      assert.ok(!texto.includes('"votos"'))
      assert.ok(!texto.includes('usadas'))
    }
  }
  empezar(p)
  sinRespuesta()
  p.enviar({ tipo: 'comodin', cual: 'grupo' }, 'j1')
  p.enviar({ tipo: 'votar', i: 3 }, 'j2')
  sinRespuesta()
  assert.equal(p.vista('j2').miVoto, 3)
  assert.equal(p.vista('j3').miVoto, null)
  assert.deepEqual(p.vista('j3').hanVotado, ['j2'])
  p.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true })
  p.enviar({ tipo: 'responder', i: opcionBuena(p) }, 'j1')
  assert.equal(p.vista('j2').correcta, p.estado.pregunta.correcta)
})

test('el estado sobrevive a JSON a mitad de partida', () => {
  const p = nueva([1, 4])
  turno(p)
  empezar(p)
  const copia = JSON.parse(JSON.stringify(p.estado))
  assert.deepEqual(copia, p.estado)
})

test('en mesa, el móvil lo tiene quien responde, sin cortina', () => {
  const p = nueva([4, 2])
  assert.equal(p.toca, null)
  empezar(p)
  assert.deepEqual(p.toca, { id: 'j1', privado: false })
})

test('con los bancos de verdad hay preguntas para todos los niveles y no se repiten en una partida', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4]) })
  const vistas = []
  while (!p.estado.acabada) {
    empezar(p)
    vistas.push(p.estado.pregunta.p)
    p.enviar({ tipo: 'responder', i: opcionBuena(p) }, quien(p))
    p.enviar({ tipo: 'seguir' }, null, { anfitrion: true })
  }
  assert.equal(new Set(vistas).size, vistas.length)
})

test('tope de vueltas por defecto: 14 hasta 5 jugadores, 10 desde 6; lo elegido a mano se respeta', () => {
  const por = (n) => prueba.opcionesPorDefecto({ jugadores: jugadoresDePrueba(Array(n).fill(4)), modo: 'mesa' }).vueltas
  assert.equal(por(5), 14)
  assert.equal(por(6), 10)
  assert.equal(por(8), 10)
  for (const vueltas of [6, 10, 14]) {
    const p = nueva([4, 4], { opciones: { vueltas } })
    let turnos = 0
    while (!p.estado.acabada) {
      assert.ok(p.enviar({ tipo: 'forzar' }, null, { anfitrion: true }))
      turnos++
    }
    assert.equal(turnos, vueltas * 2)
  }
})
