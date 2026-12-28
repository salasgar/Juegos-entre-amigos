import assert from 'node:assert/strict'
import { test } from 'node:test'
import banco from '../../../datos/farol.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { clave, MS_ESCRIBIR, MS_VOTAR, presentar } from './motor.js'

const ANFITRION = { anfitrion: true }
const nueva = (niveles, extra = {}) => simular(motor, { jugadores: jugadoresDePrueba(niveles), modo: 'sala', ...extra })
const indiceVerdad = (p) => p.estado.lista.findIndex((o) => o.verdad)
const indiceDe = (p, id) => p.estado.lista.findIndex((o) => o.autores.includes(id))

/** Antes de revelar, ninguna vista lleva la verdad, los señuelos, los autores ni los faroles ajenos. */
function sinSecretos(p) {
  const { fase, dato, faroles, ids } = p.estado
  for (const id of [null, ...ids]) {
    const texto = JSON.stringify(p.vista(id))
    assert.ok(!/"(autores|verdad|r|f|sabios|faroles|orden|votos)":/.test(texto), `${id}: ${texto}`)
    if (fase !== 'escribir') continue
    for (const secreto of [dato.r, ...dato.f, ...Object.values(faroles).filter(Boolean)]) {
      assert.ok(!texto.includes(JSON.stringify(secreto)) && !texto.includes(JSON.stringify(presentar(secreto))), `${id} ve «${secreto}»`)
    }
  }
}

/** Una partida entera: cada uno escribe un farol y todos votan la verdad. */
function jugar(p) {
  const { modo } = p.estado
  for (let pasos = 0; !p.terminada; pasos++) {
    assert.ok(pasos < 500, 'la partida no acaba')
    const { ids, fase, ronda } = p.estado
    if (fase === 'escribir') {
      for (const id of modo === 'mesa' ? ids : [...ids].reverse()) {
        sinSecretos(p)
        if (modo === 'mesa') assert.deepEqual(p.toca, { id, privado: true })
        assert.ok(p.enviar({ tipo: 'escribir', texto: `invento de ${id} ${ronda}` }, id))
      }
    } else if (fase === 'votar') {
      for (const id of ids) {
        sinSecretos(p)
        if (modo === 'mesa') assert.deepEqual(p.toca, { id, privado: true })
        assert.ok(p.enviar({ tipo: 'votar', n: indiceVerdad(p) }, id))
      }
    } else {
      assert.equal(p.toca, null)
      assert.ok(p.enviar({ tipo: 'seguir' }, modo === 'mesa' ? null : ids[0], ANFITRION))
    }
  }
}

for (const modo of ['mesa', 'sala']) {
  for (const niveles of [[4, 1, 2], [2, 3, 4, 1, 4, 3, 2, 4, 1, 3]]) {
    test(`una partida entera en ${modo} con ${niveles.length} jugadores`, () => {
      const p = nueva(niveles, { modo })
      jugar(p)
      const rondas = niveles.length >= 8 ? 4 : 6
      assert.equal(p.estado.ronda, rondas)
      // Todos votan la verdad en todas las rondas.
      for (const puntos of Object.values(p.puntuaciones)) assert.equal(puntos, rondas * 2)
    })
  }
}

test('el nivel es el menor de la mesa sin contar a los peques, o el que se fije', () => {
  const nivel = (niveles, opciones) => nueva(niveles, { opciones }).estado.nivel
  assert.equal(nivel([4, 4, 4]), 4)
  assert.equal(nivel([4, 3, 4]), 3)
  assert.equal(nivel([4, 2, 3]), 2)
  assert.equal(nivel([4, 1, 3]), 3)
  assert.equal(nivel([1, 1, 1]), 2)
  assert.equal(nivel([1, 4, 4]), 4)
  assert.equal(nivel([4, 4, 4], { nivel: 2 }), 2)
  const p = nueva([4, 4, 4])
  assert.ok(banco[4].some((d) => d.p === p.estado.dato.p))
})

test('saber la verdad al escribir da un punto y hay que inventar otra', () => {
  const p = nueva([4, 4, 4])
  const verdad = p.estado.dato.r
  assert.ok(p.enviar({ tipo: 'escribir', texto: `  ${verdad.toUpperCase()}. ` }, 'j1'))
  assert.equal(p.vista('j1').yaSupo, true)
  assert.equal(p.vista('j2').yaSupo, false)
  assert.ok(!p.vista('j2').listos.includes('j1'))
  p.ignora({ tipo: 'escribir', texto: verdad }, 'j1') // el punto, una sola vez
  for (const id of ['j1', 'j2', 'j3']) p.enviar({ tipo: 'escribir', texto: `cosa de ${id}` }, id)
  for (const id of ['j1', 'j2', 'j3']) p.enviar({ tipo: 'votar', n: indiceVerdad(p) }, id)
  while (p.estado.paso < p.estado.orden.length - 1) p.enviar({ tipo: 'seguir' }, 'j1', ANFITRION)
  assert.deepEqual(p.puntuaciones, { j1: 3, j2: 2, j3: 2 })
})

test('los faroles iguales se funden y puntúan los dos autores; engañar da un punto por voto', () => {
  const p = nueva([4, 4, 4, 4])
  p.enviar({ tipo: 'escribir', texto: 'La Zurrapa' }, 'j1')
  p.enviar({ tipo: 'escribir', texto: 'zurrapa.' }, 'j2')
  p.enviar({ tipo: 'escribir', texto: 'un zurullo de lana' }, 'j3')
  p.enviar({ tipo: 'escribir', texto: 'una zambomba rota' }, 'j4')
  const n = indiceDe(p, 'j1')
  assert.deepEqual(p.estado.lista[n].autores, ['j1', 'j2'])
  assert.equal(p.estado.lista.length, 4)
  p.ignora({ tipo: 'votar', n }, 'j1') // el suyo, no
  assert.ok(!p.vista('j1').lista.some((o) => o.n === n))
  assert.equal(p.vista('j1').lista.length, 3)
  assert.equal(p.vista('j3').lista.filter((o) => o.n === n).length, 1)
  p.enviar({ tipo: 'votar', n: indiceVerdad(p) }, 'j1')
  p.enviar({ tipo: 'votar', n: indiceVerdad(p) }, 'j2')
  p.enviar({ tipo: 'votar', n }, 'j3')
  p.enviar({ tipo: 'votar', n }, 'j4')
  assert.equal(p.estado.fase, 'revelar')
  // El marcador no se mueve hasta que se destapa la verdad, y la carta de la verdad es la última.
  while (!p.vista('j1').carta.verdad) {
    assert.deepEqual(p.puntuaciones, { j1: 0, j2: 0, j3: 0, j4: 0 })
    p.ignora({ tipo: 'seguir' }, 'j2')
    p.enviar({ tipo: 'seguir' }, 'j1', ANFITRION)
  }
  assert.equal(p.estado.paso, p.estado.orden.length - 1)
  assert.deepEqual(p.vista('j1').ganan, { j1: 4, j2: 4, j3: 0, j4: 0 })
  assert.deepEqual(p.puntuaciones, { j1: 4, j2: 4, j3: 0, j4: 0 })
})

test('siempre hay cuatro opciones o más, completadas con señuelos, aunque nadie escriba', () => {
  const p = nueva([4, 4, 4])
  p.enviar({ tipo: 'pasar' }, 'j1')
  p.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  assert.equal(p.estado.fase, 'votar')
  assert.equal(p.estado.lista.length, 4)
  assert.equal(new Set(p.estado.lista.map((o) => clave(o.texto))).size, 4)
  p.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  assert.equal(p.estado.fase, 'revelar')
  assert.equal(p.vista().carta.verdad, true) // sin votos a nadie, no hay nada más que destapar
})

test('los señuelos que engañan se destapan, sin autor', () => {
  const p = nueva([4, 4, 4])
  p.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  const falsa = p.estado.lista.findIndex((o) => !o.verdad)
  for (const id of ['j1', 'j2', 'j3']) p.enviar({ tipo: 'votar', n: falsa }, id)
  assert.deepEqual(p.vista().carta.autores, [])
  assert.deepEqual(p.vista().carta.votantes, ['j1', 'j2', 'j3'])
})

test('en sala hay tiempo para escribir y votar; en mesa no', () => {
  const p = nueva([4, 4, 4])
  assert.equal(p.estado.plazo.total, MS_ESCRIBIR)
  p.ignora({ tipo: 'tiempo' }) // antes de hora, no
  p.vencer()
  assert.equal(p.estado.fase, 'votar')
  assert.equal(p.estado.plazo.total, MS_VOTAR)
  p.vencer()
  assert.equal(p.estado.fase, 'revelar')
  assert.equal(motor.plazo(p.estado), null)
  const mesa = nueva([4, 4, 4], { modo: 'mesa' })
  assert.equal(motor.plazo(mesa.estado), null)
})

test('se ignora lo que no toca', () => {
  const p = nueva([4, 4, 4])
  p.ignora({ tipo: 'votar', n: 0 }, 'j1')
  p.ignora({ tipo: 'seguir' }, 'j1')
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.ignora({ tipo: 'escribir', texto: '   ¡!  ' }, 'j1')
  p.ignora({ tipo: 'escribir', texto: 7 }, 'j1')
  p.ignora({ tipo: 'escribir' }, 'j1')
  p.ignora({ tipo: 'escribir', texto: 'hola' }, 'otro')
  p.ignora({ tipo: 'pasar' }, 'otro')
  assert.ok(p.enviar({ tipo: 'escribir', texto: 'x'.repeat(500) }, 'j1'))
  assert.equal(p.estado.faroles.j1.length, 80)
  p.ignora({ tipo: 'escribir', texto: 'otra' }, 'j1')
  p.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  p.ignora({ tipo: 'escribir', texto: 'tarde' }, 'j2')
  for (const n of [-1, 99, 1.5, '0', undefined]) p.ignora({ tipo: 'votar', n }, 'j2')
  p.ignora({ tipo: 'votar', n: 0 }, 'otro')
  assert.ok(p.enviar({ tipo: 'votar', n: indiceVerdad(p) }, 'j2'))
  p.ignora({ tipo: 'votar', n: indiceVerdad(p) }, 'j2')
})

test('rondas por defecto: 6 hasta 7 jugadores, 4 desde 8; lo elegido a mano se respeta', () => {
  const rondas = (n) => motor.opcionesPorDefecto({ jugadores: jugadoresDePrueba(n), modo: 'mesa' }).rondas
  assert.equal(rondas(7), 6)
  assert.equal(rondas(8), 4)
  assert.equal(rondas(10), 4)
  const p = simular(motor, { jugadores: jugadoresDePrueba(9), opciones: { rondas: 6, nivel: 'grupo' }, semilla: 4 })
  assert.equal(p.vista().rondas, 6)
})
