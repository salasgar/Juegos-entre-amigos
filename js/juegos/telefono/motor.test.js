import assert from 'node:assert/strict'
import { test } from 'node:test'
import banco from '../../../datos/telefono.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { llegaIntacta, MARGEN, ordenDeMesa, segundos, VACIO } from './motor.js'
import { anadirPunto, cabe, COLORES, limpiar, medir, TOPE, validar } from './trazos.js'

const DIBUJO = [{ c: 1, g: 0, p: [10, 10, 500, 500, 900, 200] }]
/** Un dibujo distinto y reconocible para cada autor y paso. */
const dibujoDe = (id, paso) => [{ c: 0, g: 1, p: [Number(id.slice(1)), paso, 700, 700] }]
const fraseDe = (id, paso) => `descripción secreta de ${id} en el paso ${paso}`
const respuesta = (tipo, id, paso) => (tipo === 'dibujo' ? { trazos: dibujoDe(id, paso) } : { texto: fraseDe(id, paso) })

/** Lo que entrega `id` en el paso actual. */
const entregar = (partida, id, extra = {}) => partida.enviar(
  { tipo: 'listo', paso: partida.estado.paso, ...respuesta(partida.vista(id).tipo, id, partida.estado.paso), ...extra }, id)

/** La vista de cada uno solo trae la consigna que le toca: nada de otras cadenas, pasos ni autores. */
function sinSecretos(partida) {
  const { estado } = partida
  if (estado.fase !== 'paso') return
  for (const { id } of partida.jugadores) {
    const vista = partida.vista(id)
    const json = JSON.stringify(vista)
    const c = estado.cadenas.findIndex((cadena) => cadena.orden[estado.paso] === id)
    estado.cadenas.forEach((cadena, i) => {
      const todo = [{ texto: cadena.frase }, ...cadena.pasos]
      todo.forEach((hecho, k) => {
        const mia = i === c && !vista.hecho && k === estado.paso
        if (mia) return
        if (hecho.texto && hecho.texto !== VACIO) assert.ok(!json.includes(hecho.texto), `${id} ve «${hecho.texto}»`)
        if (hecho.trazos?.length) assert.ok(!json.includes(JSON.stringify(hecho.trazos)), `${id} ve un dibujo ajeno`)
      })
    })
    assert.ok(!('dueno' in vista) && !('cadenas' in vista))
    if (vista.consigna) assert.deepEqual(Object.keys(vista.consigna).length, 1)
  }
}

/** Juega los pasos de la sala, en orden revuelto. */
function jugarPasosSala(partida) {
  let guardia = 0
  while (partida.estado.fase === 'paso' && guardia++ < 20) {
    const paso = partida.estado.paso
    sinSecretos(partida)
    for (const { id } of [...partida.jugadores].reverse()) {
      assert.ok(entregar(partida, id), `${id} no puede entregar el paso ${paso}`)
      sinSecretos(partida)
    }
  }
}

function jugarFinalSala(partida) {
  while (partida.estado.fase !== 'fin') {
    const e = partida.estado
    if (e.fase === 'final') partida.enviar({ tipo: 'siguiente' }, 'j1', { anfitrion: true })
    else if (e.fase === 'voto') {
      for (const { id } of partida.jugadores) {
        const item = e.cadenas[e.actual].pasos.findIndex((p) => p.autor !== id) + 1
        partida.enviar({ tipo: 'votar', item }, id)
      }
      assert.equal(partida.estado.fase, 'corazones')
    } else partida.enviar({ tipo: 'siguiente' }, 'j1', { anfitrion: true })
  }
}

test('en sala, una cadena por jugador, nadie dos veces en la misma y hasta 6 pasos', () => {
  for (const niveles of [[4, 1, 2], [4, 3, 2, 1, 1], [1, 2, 3, 4, 1, 2, 3, 4, 1, 2]]) {
    const jugadores = jugadoresDePrueba(niveles)
    const partida = simular(motor, { jugadores, modo: 'sala', semilla: 5 })
    const pasos = Math.min(jugadores.length, 6)
    const { cadenas } = partida.estado
    assert.equal(cadenas.length, jugadores.length)
    for (const c of cadenas) assert.equal(new Set(c.orden).size, pasos)
    for (let k = 0; k < pasos; k++) assert.equal(new Set(cadenas.map((c) => c.orden[k])).size, jugadores.length)
    assert.deepEqual(cadenas.map((c) => c.orden[0]), cadenas.map((c) => c.dueno))
    // La frase es del nivel de quien la recibe.
    for (const c of cadenas) assert.ok(banco[partida.estado.niveles[c.dueno]].includes(c.frase))
    jugarPasosSala(partida)
    assert.equal(partida.estado.fase, 'final')
    for (const c of partida.estado.cadenas) {
      assert.equal(c.pasos.length, pasos)
      assert.deepEqual(c.pasos.map((p) => p.tipo), Array.from({ length: pasos }, (_, k) => (k % 2 ? 'texto' : 'dibujo')))
    }
    jugarFinalSala(partida)
    assert.ok(partida.terminada)
    const total = Object.values(partida.puntuaciones).reduce((a, b) => a + b, 0)
    assert.equal(total, jugadores.length * jugadores.length) // un corazón por jugador y cadena
  }
})

test('en mesa, una cadena por ronda, con cortina en cada paso y como mucho 8 pasos', () => {
  for (const [niveles, rondas] of [[[4, 1, 2], 1], [[1, 1, 3, 4, 2], 2], [[1, 2, 3, 4, 1, 2, 3, 4, 1, 2], 4]]) {
    const jugadores = jugadoresDePrueba(niveles)
    const partida = simular(motor, { jugadores, modo: 'mesa', semilla: 9, opciones: { rondas } })
    const pasos = Math.min(jugadores.length, 8)
    const abridores = []
    let vueltas = 0
    while (!partida.terminada && vueltas++ < 200) {
      const e = partida.estado
      if (e.fase === 'paso') {
        const toca = partida.toca
        assert.equal(toca.privado, true)
        assert.equal(partida.estado.cadenas[0].orden.length, pasos)
        if (e.paso === 0) abridores.push(toca.id)
        assert.equal(motor.plazo(e), null) // hasta que no coge el móvil no corre el tiempo
        assert.ok(partida.enviar({ tipo: 'destapar' }, toca.id))
        sinSecretos(partida)
        const otro = jugadores.find((j) => j.id !== toca.id).id
        partida.ignora({ tipo: 'listo', paso: e.paso, texto: 'x', trazos: DIBUJO }, otro)
        assert.ok(entregar(partida, toca.id))
      } else {
        assert.equal(partida.toca, null)
        if (e.fase === 'voto') assert.ok(partida.enviar({ tipo: 'votar', item: 1 }))
        else assert.ok(partida.enviar({ tipo: 'siguiente' }))
      }
    }
    assert.ok(partida.terminada)
    assert.equal(abridores.length, rondas)
    assert.equal(new Set(abridores).size > 1 || rondas === 1, true)
    assert.equal(partida.puntuaciones[abridores[0]] >= 1, true)
  }
})

test('los peques caen en los pasos de dibujar', () => {
  const ids = ['j1', 'j2', 'j3', 'j4', 'j5']
  const niveles = { j1: 4, j2: 1, j3: 3, j4: 1, j5: 2 }
  for (let inicio = 0; inicio < 5; inicio++) {
    const orden = ordenDeMesa(ids, niveles, inicio, 5)
    assert.equal(new Set(orden).size, 5)
    for (const k of [1, 3]) assert.notEqual(niveles[orden[k]], 1, orden.join())
  }
  // Con más peques que huecos de dibujar, alguno escribe, y nadie se queda fuera.
  const orden = ordenDeMesa(['a', 'b', 'c'], { a: 1, b: 1, c: 1 }, 0, 3)
  assert.equal(new Set(orden).size, 3)
})

test('tiempos por nivel', () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => segundos('dibujo', n)), [100, 100, 75, 75])
  assert.deepEqual([1, 2, 3, 4].map((n) => segundos('texto', n)), [60, 60, 45, 45])
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 1, 2]), modo: 'sala' })
  assert.equal(partida.vista('j1').total, 75_000)
  assert.equal(partida.vista('j2').total, 100_000)
  assert.equal(partida.vista('j1').fin - partida.ahora, 75_000)
  assert.equal(motor.plazo(partida.estado).fin - partida.ahora, 100_000 + MARGEN.sala)
})

test('al acabarse el tiempo, o si la anfitriona no espera, lo que falta queda vacío o «???»', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  partida.ignora({ tipo: 'tiempo' }) // aún no toca
  entregar(partida, 'j1')
  partida.ignora({ tipo: 'forzar' }, 'j2') // no es la anfitriona
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true }))
  assert.equal(motor.plazo(partida.estado).fin, partida.ahora + MARGEN.sala)
  assert.equal(partida.vista('j2').fin, partida.ahora)
  // En ese margen aún llega un dibujo a medias.
  assert.ok(entregar(partida, 'j2'))
  partida.vencer()
  assert.equal(partida.estado.paso, 1)
  assert.equal(partida.estado.cadenas.flatMap((c) => c.pasos).filter((p) => !p.trazos.length).length, 1)
  // Un texto en blanco es «???».
  const quien = partida.estado.cadenas[0].orden[1]
  assert.ok(partida.enviar({ tipo: 'listo', paso: 1, texto: '   ' }, quien))
  assert.equal(partida.estado.cadenas[0].pasos[1].texto, VACIO)
  partida.vencer()
  assert.equal(partida.estado.paso, 2)
  assert.ok(partida.estado.cadenas.every((c) => c.pasos[1].texto))
})

test('en mesa, el tiempo cierra el paso aunque no se toque nada', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'mesa' })
  const id = partida.toca.id
  partida.enviar({ tipo: 'destapar' }, id)
  partida.ignora({ tipo: 'destapar' }, id) // recargar no alarga el tiempo
  partida.vencer()
  assert.equal(partida.estado.paso, 1)
  partida.ignora({ tipo: 'forzar' })
})

test('lo que no toca se ignora', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(4), modo: 'sala' })
  partida.ignora({ tipo: 'listo', paso: 1, texto: 'x' }, 'j1')
  partida.ignora({ tipo: 'listo', paso: 0, texto: 'x' }, 'j1') // toca dibujar
  partida.ignora({ tipo: 'listo', paso: 0, trazos: [{ c: 99, g: 0, p: [1, 1] }] }, 'j1')
  partida.ignora({ tipo: 'listo', paso: 0, trazos: 'no' }, 'j1')
  partida.ignora({ tipo: 'listo', paso: 0, trazos: DIBUJO }, 'intruso')
  partida.ignora({ tipo: 'listo', paso: 0, trazos: DIBUJO }, null)
  partida.ignora({ tipo: 'votar', item: 1 }, 'j1')
  partida.ignora({ tipo: 'siguiente' }, 'j1')
  assert.ok(entregar(partida, 'j1'))
  partida.ignora({ tipo: 'listo', paso: 0, trazos: DIBUJO }, 'j1') // dos veces no
  assert.equal(partida.vista('j1').hecho, true)
  assert.equal(partida.vista('j1').consigna, null)
  assert.deepEqual(partida.vista('j2').listos, ['j1'])
})

test('con «Frases propias», cada uno escribe la suya; en blanco, sale una del banco', () => {
  const jugadores = jugadoresDePrueba([4, 1, 3])
  const partida = simular(motor, { jugadores, modo: 'sala', opciones: { frasesPropias: true } })
  assert.equal(partida.estado.fase, 'frase')
  assert.ok(partida.enviar({ tipo: 'listo', texto: 'Un erizo futbolista' }, 'j1'))
  partida.ignora({ tipo: 'listo', texto: 'otra' }, 'j1')
  assert.ok(!JSON.stringify(partida.vista('j2')).includes('erizo'))
  assert.ok(partida.enviar({ tipo: 'listo', texto: '' }, 'j2'))
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true }))
  partida.vencer()
  assert.equal(partida.estado.fase, 'paso')
  const [c1, c2, c3] = ['j1', 'j2', 'j3'].map((id) => partida.estado.cadenas.find((c) => c.dueno === id))
  assert.equal(c1.frase, 'Un erizo futbolista')
  assert.ok(banco[1].includes(c2.frase) && !c2.propia)
  assert.ok(banco[3].includes(c3.frase))
})

test('el final se enseña paso a paso, se vota y puntúa; nadie vota lo suyo', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  jugarPasosSala(partida)
  const anfitrion = { anfitrion: true }
  assert.equal(partida.vista('j2').items.length, 1)
  assert.equal(partida.vista('j2').quedan, 3)
  partida.ignora({ tipo: 'siguiente' }, 'j2')
  // Un segundo toque que llega tarde (trae la pantalla de antes) no se salta nada.
  assert.ok(partida.enviar({ tipo: 'siguiente', cadena: 1, vistos: 1 }, 'j1', anfitrion))
  partida.ignora({ tipo: 'siguiente', cadena: 1, vistos: 1 }, 'j1', anfitrion)
  partida.ignora({ tipo: 'siguiente', cadena: 2, vistos: 2 }, 'j1', anfitrion)
  assert.equal(partida.vista('j2').items.length, 2)
  for (let i = 3; i <= 4; i++) {
    partida.enviar({ tipo: 'siguiente' }, 'j1', anfitrion)
    assert.equal(partida.vista('j2').items.length, i)
  }
  partida.enviar({ tipo: 'siguiente' }, 'j1', anfitrion)
  assert.equal(partida.estado.fase, 'voto')
  const { pasos } = partida.estado.cadenas[0]
  const [a, b] = [pasos[0].autor, pasos[1].autor]
  partida.ignora({ tipo: 'votar', item: 1 }, a)
  partida.ignora({ tipo: 'votar', item: 0 }, b)
  partida.ignora({ tipo: 'votar', item: 9 }, b)
  partida.ignora({ tipo: 'votar', item: '1' }, b)
  assert.ok(partida.enviar({ tipo: 'votar', item: 1 }, b))
  assert.deepEqual(partida.vista(a).hanVotado, [b])
  assert.equal(partida.vista(a).miVoto, null)
  partida.ignora({ tipo: 'forzar' }, b)
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', anfitrion))
  assert.equal(partida.estado.fase, 'corazones')
  assert.deepEqual(partida.vista().corazones, { 1: 1 })
  assert.equal(partida.puntuaciones[a], 1)
  assert.equal(partida.vista('j1').intacta, false)
})

test('«¡Ha llegado intacta!»: el último texto, sin mirar tildes, artículos ni emoji, y un punto para todos', () => {
  const cadena = (ultimo) => ({ frase: '🐱 Un gato con sombrero', pasos: [{ tipo: 'dibujo' }, { tipo: 'texto', texto: ultimo }, { tipo: 'dibujo' }] })
  assert.ok(llegaIntacta(cadena('gato con sombrero')))
  assert.ok(llegaIntacta(cadena('¡El Gato con el Sombrero!')))
  assert.ok(!llegaIntacta(cadena('gato con gorro')))
  assert.ok(!llegaIntacta(cadena(VACIO)))

  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  const c = partida.estado.cadenas[0]
  for (const { id } of partida.jugadores) entregar(partida, id)
  for (const { id } of partida.jugadores) {
    const mia = partida.estado.cadenas.find((x) => x.orden[1] === id)
    entregar(partida, id, mia.dueno === c.dueno ? { texto: c.frase } : {})
  }
  for (const { id } of partida.jugadores) entregar(partida, id)
  const host = { anfitrion: true }
  for (let i = 0; i < 4; i++) partida.enviar({ tipo: 'siguiente' }, 'j1', host)
  partida.enviar({ tipo: 'forzar' }, 'j1', host)
  assert.equal(partida.estado.intacta, true)
  assert.deepEqual(Object.values(partida.puntuaciones), [1, 1, 1])
})

test('el estado sobrevive a JSON a media partida y se puede seguir', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  for (const { id } of partida.jugadores) entregar(partida, id)
  const copia = JSON.parse(JSON.stringify(partida.estado))
  assert.deepEqual(copia, partida.estado)
  const siguiente = motor.aplicar(copia, { tipo: 'listo', paso: 1, texto: 'sigo', de: 'j1', anfitrion: true }, { ahora: partida.ahora })
  assert.notEqual(siguiente, copia)
})

test('las vistas no pasan de lo que cabe en la red, ni con muchos jugadores y dibujos al tope', () => {
  const gordo = []
  while (cabe(gordo, { c: 0, g: 0, p: Array(200).fill(1000) })) gordo.push({ c: 0, g: 0, p: Array(200).fill(1000) })
  assert.ok(validar(gordo))
  const partida = simular(motor, { jugadores: jugadoresDePrueba(6), modo: 'sala' })
  while (partida.estado.fase === 'paso') {
    for (const { id } of partida.jugadores) entregar(partida, id, { trazos: gordo })
  }
  for (let i = 0; i < 6; i++) partida.enviar({ tipo: 'siguiente' }, 'j1', { anfitrion: true })
  assert.ok(JSON.stringify(partida.vista('j1')).length < 100_000)
  assert.ok(JSON.stringify({ tipo: 'listo', paso: 4, trazos: gordo }).length < 20_000)
})

test('trazos: simplificar, medir y validar', () => {
  let p = anadirPunto([], 10.4, -5)
  assert.deepEqual(p, [10, 0])
  assert.equal(anadirPunto(p, 13, 3), p) // demasiado cerca
  p = anadirPunto(p, 1200, 500)
  assert.deepEqual(p, [10, 0, 1000, 500])
  assert.ok(validar([]) && validar(DIBUJO))
  for (const mal of [null, 'x', [null], [{ c: 0, g: 0, p: [] }], [{ c: 0, g: 0, p: [1] }], [{ c: 0, g: 0, p: [1, 2.5] }],
    [{ c: COLORES.length, g: 0, p: [1, 2] }], [{ c: 0, g: 2, p: [1, 2] }], [{ c: 0, g: 0, p: [1, 1001] }]]) {
    assert.ok(!validar(mal), JSON.stringify(mal))
  }
  const enorme = [{ c: 0, g: 0, p: Array(10_000).fill(1000) }]
  assert.ok(medir(enorme) > TOPE && !validar(enorme))
  assert.deepEqual(limpiar([{ c: 1, g: 1, p: [1, 2], sobra: 3 }]), [{ c: 1, g: 1, p: [1, 2] }])
})
