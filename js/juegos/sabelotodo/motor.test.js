import assert from 'node:assert/strict'
import test from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import { TEMAS } from '../../nucleo/preguntas.js'
import { CASTIGO, crearMotor, GIRO, LECTURA_MAXIMA } from './motor.js'

// Un banco falso con todos los temas y niveles: la correcta empieza por «SI».
const BANCOS = Object.fromEntries(TEMAS.map(({ id }) => [id, Object.fromEntries([1, 2, 3, 4].map((nivel) => [nivel,
  [1, 2, 3].flatMap((d) => Array.from({ length: 12 }, (_, i) => ({
    p: `${id} n${nivel} d${d} q${i}`, o: [`SI ${id}${i}`, 'no a', 'no b', 'no c'], d, e: `explicación secreta ${i}`,
  })))]))]))
const motor = crearMotor(BANCOS)

const nueva = (niveles, { modo = 'sala', rondas = 5, semilla = 3 } = {}) =>
  simular(motor, { jugadores: jugadoresDePrueba(niveles), opciones: { rondas }, modo, semilla })

const bien = (p, id) => p.estado.preguntas[id].correcta
const mal = (p, id) => (bien(p, id) + 1) % 4
const jefe = { anfitrion: true }
/** En sala: deja pasar la ruleta y abre las preguntas. */
const aPregunta = (p) => { p.vencer(); assert.equal(p.estado.fase, 'pregunta') }
const todos = (p, como = bien) => { for (const id of [...p.estado.ids].reverse()) p.enviar({ tipo: 'responder', opcion: como(p, id) }, id) }
const seguir = (p) => p.enviar({ tipo: 'seguir' }, 'j1', jefe)

/** Nada de la correcta, de la explicación ni de lo de otros. */
function sinSecretos(p) {
  if (p.estado.fase !== 'pregunta') return
  for (const id of p.estado.ids) {
    const texto = JSON.stringify(p.vista(id))
    assert.ok(!/correcta|explicación secreta|resultados|"e":/.test(texto), texto)
    for (const otro of p.estado.ids) {
      if (otro !== id && p.estado.preguntas[otro]) assert.ok(!texto.includes(p.estado.preguntas[otro].p), 'pregunta ajena')
    }
  }
}

for (const niveles of [[1, 4], [1, 1, 2, 2, 3, 3, 4, 4, 1, 2, 3, 4]]) {
  test(`partida entera en sala con ${niveles.length} jugadores`, () => {
    const p = nueva(niveles, { rondas: 6 })
    const temas = []
    const dificultades = []
    for (let ronda = 1; ronda <= 6; ronda++) {
      assert.equal(p.estado.fase, 'tema')
      temas.push(p.estado.tema)
      aPregunta(p)
      sinSecretos(p)
      const q = p.estado.preguntas.j1
      assert.match(q.p, new RegExp(`^${p.estado.tema} n${p.estado.niveles.j1} `))
      dificultades.push(Number(/ d(\d)/.exec(q.p)[1]))
      for (const [id, x] of Object.entries(p.estado.preguntas)) assert.match(x.p, new RegExp(` n${p.estado.niveles[id]} `))
      todos(p)
      assert.equal(p.estado.fase, 'solucion')
      seguir(p)
    }
    assert.ok(p.terminada)
    assert.deepEqual(dificultades, [1, 1, 2, 2, 3, 3])
    assert.ok(temas.every((t, i) => t !== temas[i - 1]), 'no se repite tema seguido')
    const enunciados = p.estado.usadas
    assert.equal(new Set(enunciados).size, enunciados.length, 'sin preguntas repetidas')
  })
}

test('partida entera en mesa: una ronda es una vuelta', () => {
  const p = nueva([1, 2, 4], { modo: 'mesa' })
  let turnos = 0
  while (!p.terminada) {
    const { id, privado } = p.toca
    assert.equal(privado, false)
    assert.equal(id, p.estado.ids[turnos % 3])
    assert.equal(p.estado.ronda, Math.floor(turnos / 3) + 1)
    const otro = p.estado.ids.find((x) => x !== id)
    p.ignora({ tipo: 'girar' }, otro)
    p.enviar({ tipo: 'girar' }, id, jefe)
    assert.equal(motor.plazo(p.estado), null)
    p.ignora({ tipo: 'seguir' }, id) // la ruleta aún no ha caído
    p.esperar(GIRO)
    p.ignora({ tipo: 'juego', si: true }, otro)
    p.enviar({ tipo: 'seguir' }, id, jefe)
    assert.deepEqual(Object.keys(p.estado.preguntas), [id])
    sinSecretos(p)
    p.ignora({ tipo: 'responder', opcion: 0 }, otro)
    p.enviar({ tipo: 'responder', opcion: bien(p, id) }, id)
    assert.equal(p.estado.fase, 'solucion')
    seguir(p)
    turnos++
  }
  assert.equal(turnos, 15)
})

test('puntos: acierto, rapidez sobre su propio tiempo, racha y final doble', () => {
  const p = nueva([1, 4])
  aPregunta(p)
  p.enviar({ tipo: 'leido' }, 'j1')
  p.esperar(10_000)
  p.enviar({ tipo: 'responder', opcion: bien(p, 'j2') }, 'j2') // le sobran 10 de 20 s
  p.enviar({ tipo: 'responder', opcion: bien(p, 'j1') }, 'j1') // le sobran 20 de 30 s
  assert.deepEqual(p.puntuaciones, { j1: 133, j2: 125 })
  seguir(p)
  aPregunta(p)
  p.enviar({ tipo: 'responder', opcion: bien(p, 'j2') }, 'j2') // al momento: 100 + 50 + 10 de racha
  p.enviar({ tipo: 'responder', opcion: mal(p, 'j1') }, 'j1')
  assert.deepEqual(p.puntuaciones, { j1: 133, j2: 285 })
  assert.equal(p.estado.rachas.j1, 0)
  for (let ronda = 3; ronda <= 4; ronda++) { seguir(p); aPregunta(p); todos(p) }
  seguir(p)
  aPregunta(p)
  assert.equal(p.vista('j1').final, true)
  const antes = { ...p.puntuaciones }
  todos(p)
  assert.equal(p.puntuaciones.j2 - antes.j2, (150 + 40) * 2)
})

test('la racha no pasa de +50', () => {
  const p = nueva([4, 4], { rondas: 10 })
  for (let ronda = 1; ronda <= 8; ronda++) {
    aPregunta(p)
    todos(p)
    assert.equal(p.estado.resultados.j1.puntos, 150 + Math.min(50, 10 * (ronda - 1)))
    seguir(p)
  }
})

test('«Me la juego»: dos por partida, el doble o −50, nunca bajo cero, y en la final no', () => {
  const p = nueva([4, 4], { rondas: 5 })
  const activar = (id) => p.enviar({ tipo: 'juego', si: true }, id)
  p.ignora({ tipo: 'juego', si: true }, 'j1') // todavía gira
  p.esperar(GIRO)
  assert.ok(activar('j1'))
  p.enviar({ tipo: 'juego', si: false }, 'j1') // se arrepiente: no gasta
  assert.ok(activar('j1'))
  assert.ok(activar('j2'))
  assert.equal(p.vista('j2').juega, true)
  aPregunta(p)
  assert.equal(p.estado.comodines.j1, 1)
  p.enviar({ tipo: 'responder', opcion: bien(p, 'j1') }, 'j1')
  p.enviar({ tipo: 'responder', opcion: mal(p, 'j2') }, 'j2')
  assert.deepEqual(p.puntuaciones, { j1: 300, j2: 0 }) // j2 estaba a cero: no baja
  seguir(p)
  p.esperar(GIRO)
  activar('j1')
  aPregunta(p)
  const antes = p.puntuaciones.j1
  p.enviar({ tipo: 'responder', opcion: mal(p, 'j1') }, 'j1')
  p.enviar({ tipo: 'responder', opcion: bien(p, 'j2') }, 'j2')
  assert.equal(p.puntuaciones.j1, antes - CASTIGO)
  seguir(p)
  p.esperar(GIRO)
  p.ignora({ tipo: 'juego', si: true }, 'j1') // no le quedan
  for (let ronda = 3; ronda <= 4; ronda++) { aPregunta(p); todos(p); seguir(p) }
  p.esperar(GIRO)
  p.ignora({ tipo: 'juego', si: true }, 'j2') // final
})

test('nivel 1: 30 s desde que acaba la lectura; sin aviso, hay un tope', () => {
  const p = nueva([1, 4])
  aPregunta(p)
  assert.equal(p.vista('j1').leyendo, true)
  p.ignora({ tipo: 'leido' }, 'j2')
  p.esperar(8000)
  p.enviar({ tipo: 'leido' }, 'j1')
  p.ignora({ tipo: 'leido' }, 'j1')
  assert.equal(p.estado.fines.j1, p.ahora + 30_000)
  p.vencer() // primero se le acaba a quien tiene 20 s
  assert.equal(p.estado.fase, 'pregunta')
  assert.deepEqual(p.vista('j1').hechos, ['j2'])
  p.ignora({ tipo: 'responder', opcion: 0 }, 'j2')
  p.vencer()
  assert.equal(p.estado.fase, 'solucion')
  assert.equal(p.estado.resultados.j1.elegida, null)

  const q = nueva([1, 1], { semilla: 5 })
  aPregunta(q)
  const empieza = q.ahora
  q.vencer()
  assert.equal(q.ahora - empieza, 30_000 + LECTURA_MAXIMA)
  assert.equal(q.estado.fase, 'solucion')
})

test('lo que no toca se ignora, y forzar solo lo hace el anfitrión', () => {
  const p = nueva([2, 3, 4])
  p.ignora({ tipo: 'responder', opcion: 0 }, 'j1')
  p.ignora({ tipo: 'seguir' }, 'j1', jefe)
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.ignora({ tipo: 'tiempo' })
  p.ignora({ tipo: 'juego', si: true }, 'ajeno')
  p.enviar({ tipo: 'forzar' }, 'j1', jefe)
  assert.equal(p.estado.fase, 'pregunta')
  p.ignora({ tipo: 'juego', si: true }, 'j1')
  p.ignora({ tipo: 'tiempo' })
  for (const opcion of [-1, 4, 1.5, '0', undefined]) p.ignora({ tipo: 'responder', opcion }, 'j1')
  p.ignora({ tipo: 'responder', opcion: 0 }, 'ajeno')
  p.enviar({ tipo: 'responder', opcion: 0 }, 'j2')
  p.ignora({ tipo: 'responder', opcion: 1 }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', jefe)
  assert.equal(p.estado.fase, 'solucion')
  assert.equal(p.estado.resultados.j1.elegida, null)
  p.ignora({ tipo: 'seguir' }, 'j2')
  p.ignora({ tipo: 'forzar' }, 'j1', jefe)
})

test('el estado sobrevive a JSON a mitad de partida', () => {
  const p = nueva([1, 3])
  aPregunta(p)
  p.enviar({ tipo: 'responder', opcion: 0 }, 'j1')
  const copia = JSON.parse(JSON.stringify(p.estado))
  assert.deepEqual(copia, p.estado)
  const sigue = motor.aplicar(copia, { tipo: 'forzar', de: 'j1', anfitrion: true }, { ahora: p.ahora })
  assert.equal(sigue.fase, 'solucion')
})

test('con muy pocas preguntas se repiten y no se rompe; con el banco de verdad también', async () => {
  const pocas = Object.fromEntries(TEMAS.map(({ id }) => [id, { 4: BANCOS[id][4].slice(0, 1) }]))
  const real = (await import('./motor.js')).default
  for (const [m, niveles] of [[crearMotor(pocas), [4, 4, 4]], [real, [1, 2, 3, 4]]]) {
    const p = simular(m, { jugadores: jugadoresDePrueba(niveles), opciones: { rondas: 15 }, modo: 'sala', semilla: 9 })
    while (!p.terminada) {
      if (p.estado.fase === 'solucion') seguir(p)
      else p.enviar({ tipo: 'forzar' }, 'j1', jefe)
    }
  }
})

test('rondas por defecto: 5 en mesa, 10 en sala; lo elegido a mano se respeta', () => {
  const jugadores = jugadoresDePrueba(6)
  assert.equal(motor.opcionesPorDefecto({ jugadores, modo: 'mesa' }).rondas, 5)
  assert.equal(motor.opcionesPorDefecto({ jugadores, modo: 'sala' }).rondas, 10)
  for (const [modo, rondas] of [['mesa', 12], ['sala', 7]]) {
    assert.equal(nueva([1, 2, 3, 4], { modo, rondas }).estado.rondas, rondas)
  }
})
