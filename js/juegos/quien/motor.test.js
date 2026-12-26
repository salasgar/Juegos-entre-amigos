import assert from 'node:assert/strict'
import { test } from 'node:test'
import preguntas from '../../../datos/quien.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const idsDe = (p) => p.jugadores.map((j) => j.id)
const nivelDe = (t) => preguntas.find((p) => p.t === t).n
const jugar = (cuantos, { modo = 'mesa', opciones = {}, semilla = 1 } = {}) =>
  simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla })
const manda = { anfitrion: true }
const suma = (puntos) => Object.values(puntos).reduce((a, b) => a + b, 0)

/** Las vistas no dicen quién ha votado a quién durante el voto. */
function sinSecretos(p) {
  if (p.estado.fase !== 'voto') return
  for (const id of [null, ...idsDe(p)]) {
    const v = p.vista(id)
    assert.equal(v.votos, undefined)
    assert.equal(v.titulos, undefined)
    assert.equal(v.miVoto, p.estado.votos[id] ?? null)
    const texto = JSON.stringify({ ...v, puntos: null, hanVotado: null, miVoto: null, pregunta: null })
    for (const j of idsDe(p)) assert.ok(!texto.includes(`"${j}"`), `la vista de ${id} nombra a ${j}`)
  }
}

function partidaSecreta(p) {
  const ids = idsDe(p)
  const vistas = new Set()
  let vueltas = 0
  while (p.estado.fase !== 'diplomas') {
    assert.ok(vueltas++ < 200)
    if (p.estado.fase === 'pregunta') p.enviar({ tipo: 'seguir' })
    else if (p.estado.fase === 'voto') {
      vistas.add(p.estado.pregunta)
      // En sala, en orden inverso; en mesa, quien diga aQuienToca. Todos votan a j1 menos el último, que vota a j2.
      const orden = p.estado.modo === 'sala' ? [...ids].reverse() : [p.toca.id]
      for (const de of orden) {
        sinSecretos(p)
        p.enviar({ tipo: 'votar', id: de === ids.at(-1) ? ids[1] : ids[0] }, de)
      }
    } else if (p.estado.fase === 'recuento') p.enviar({ tipo: 'seguir' }, ids[0], manda)
  }
  return vistas
}

for (const modo of ['mesa', 'sala']) {
  for (const cuantos of [3, 12]) {
    test(`partida entera de voto secreto, ${modo}, ${cuantos} jugadores`, () => {
      const p = jugar(cuantos, { modo, opciones: { forma: 'secreto', preguntas: 7 } })
      const ids = idsDe(p)
      const vistas = partidaSecreta(p)
      assert.equal(vistas.size, 7, 'sin preguntas repetidas')
      // j1 gana siempre (con 3 jugadores, 2 votos contra 1); aciertan todos menos el último.
      for (const [i, id] of ids.entries()) assert.equal(p.puntuaciones[id], i === ids.length - 1 ? 0 : 7)
      const titulos = p.vista(ids[0]).titulos
      assert.equal(titulos[ids[0]].length, 7)
      assert.equal(titulos[ids[1]].length, 0)
      assert.ok(!p.terminada)
      p.enviar({ tipo: 'seguir' }, ids[0], manda)
      assert.ok(p.terminada)
      assert.deepEqual(motor.unidad(p.estado), ['punto', 'puntos'])
    })
  }
}

test('a la de tres: partida entera, cuenta atrás, empates y clasificación por títulos', () => {
  const p = jugar(4, { opciones: { preguntas: 5 } })
  for (let ronda = 1; ronda <= 5; ronda++) {
    assert.equal(p.estado.fase, 'pregunta')
    assert.equal(p.toca, null)
    p.enviar({ tipo: 'seguir' })
    assert.equal(p.estado.fase, 'cuenta')
    p.ignora({ tipo: 'senalad' }) // antes de tiempo
    p.ignora({ tipo: 'senalados', ids: ['j1'] })
    p.vencer()
    assert.equal(p.estado.fase, 'senalar')
    p.ignora({ tipo: 'senalados', ids: [] })
    p.ignora({ tipo: 'senalados', ids: ['nadie'] })
    p.ignora({ tipo: 'senalados' })
    p.enviar({ tipo: 'senalados', ids: ronda === 1 ? ['j2', 'j3'] : ['j2'] })
    assert.equal(p.estado.fase, 'recuento')
    p.enviar({ tipo: 'seguir' })
  }
  assert.equal(p.estado.fase, 'diplomas')
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 5, j3: 1, j4: 0 })
  assert.deepEqual(motor.unidad(p.estado), ['título', 'títulos'])
  p.enviar({ tipo: 'seguir' })
  assert.ok(p.terminada)
})

test('empate en la votación: valen todos los empatados; votar a uno mismo vale', () => {
  const p = jugar(4, { modo: 'sala' })
  p.enviar({ tipo: 'votar', id: 'j1' }, 'j1')
  p.enviar({ tipo: 'votar', id: 'j1' }, 'j2')
  p.enviar({ tipo: 'votar', id: 'j3' }, 'j3')
  p.enviar({ tipo: 'votar', id: 'j3' }, 'j4')
  assert.equal(p.estado.fase, 'recuento')
  assert.deepEqual(p.estado.ganadores, ['j1', 'j3'])
  assert.equal(suma(p.puntuaciones), 4)
  assert.equal(p.estado.titulos.j1.length, 1)
  assert.equal(p.estado.titulos.j3.length, 1)
})

test('forzar cierra la votación solo si lo dice quien dirige, también sin votos', () => {
  const p = jugar(3, { modo: 'sala' })
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'votar', id: 'j3' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.equal(p.estado.fase, 'recuento')
  assert.deepEqual(p.puntuaciones, { j1: 0, j2: 1, j3: 0 })
  p.enviar({ tipo: 'seguir' }, 'j1', manda)
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.deepEqual(p.estado.ganadores, [])
  assert.equal(suma(p.puntuaciones), 1)
})

test('acciones fuera de sitio o de otro, ignoradas', () => {
  const p = jugar(3, { modo: 'sala' })
  p.ignora({ tipo: 'otra' }, 'j2')
  p.ignora({ tipo: 'seguir' }, 'j1')
  p.ignora({ tipo: 'votar', id: 'zz' }, 'j1')
  p.ignora({ tipo: 'votar', id: 'j1' }, 'zz')
  p.ignora({ tipo: 'votar', id: 'j1' })
  p.enviar({ tipo: 'votar', id: 'j2' }, 'j1')
  p.ignora({ tipo: 'votar', id: 'j2' }, 'j1')
  p.enviar({ tipo: 'votar', id: 'j3' }, 'j1') // cambia de idea
  p.ignora({ tipo: 'seguir' }, 'j2')
})

test('otra pregunta no gasta turno y borra los votos', () => {
  const p = jugar(3, { modo: 'sala' })
  const primera = p.estado.pregunta
  p.enviar({ tipo: 'votar', id: 'j2' }, 'j1')
  p.enviar({ tipo: 'otra' }, 'j1', manda)
  assert.notEqual(p.estado.pregunta, primera)
  assert.equal(p.estado.ronda, 1)
  assert.deepEqual(p.estado.votos, {})
  const q = jugar(3)
  const antes = q.estado.pregunta
  q.enviar({ tipo: 'otra' })
  assert.notEqual(q.estado.pregunta, antes)
  assert.equal(q.estado.ronda, 1)
})

test('solo salen preguntas del nivel del más joven, como mucho', () => {
  const casos = [[[4, 1, 3], 1], [[2, 2, 4], 2], [[3, 3, 3], 3], [[4, 4, 4], 3], [[4, 2, 3], 2]]
  for (const [niveles, tope] of casos) {
    const p = simular(motor, { jugadores: jugadoresDePrueba(niveles), modo: 'sala', opciones: { preguntas: 20 }, semilla: 3 })
    const salidas = []
    for (let i = 0; i < 70; i++) {
      salidas.push(nivelDe(p.estado.pregunta))
      p.enviar({ tipo: 'otra' }, 'j1', manda)
    }
    assert.ok(salidas.every((n) => n <= tope), `${niveles}: ${Math.max(...salidas)}`)
    if (tope > 1) assert.ok(salidas.includes(tope), `${niveles}: nunca sale una de nivel ${tope}`)
    assert.equal(p.estado.peque, niveles.includes(1))
  }
})

test('las opciones se acotan y el estado sobrevive a JSON a mitad de partida', () => {
  assert.equal(jugar(3, { opciones: { preguntas: 99 } }).estado.total, 20)
  assert.equal(jugar(3, { opciones: { preguntas: 1 } }).estado.total, 5)
  assert.equal(jugar(3, { modo: 'sala', opciones: { forma: 'tres' } }).estado.forma, 'secreto')
  const p = jugar(3, { opciones: { forma: 'secreto' } })
  p.enviar({ tipo: 'seguir' })
  p.enviar({ tipo: 'votar', id: 'j2' }, 'j1')
  const copia = JSON.parse(JSON.stringify(p.estado))
  const sigue = motor.aplicar(copia, { tipo: 'votar', id: 'j2', de: 'j2', anfitrion: true }, { ahora: 1 })
  assert.deepEqual(sigue.votos, { j1: 'j2', j2: 'j2' })
})
