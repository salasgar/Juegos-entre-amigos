import assert from 'node:assert/strict'
import { test } from 'node:test'
import mazos from '../../../datos/frente.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import { detectar, elevacion, giroParaLeer, PAUSA, sinReferencia } from './inclinacion.js'
import motor, { PISTAS } from './motor.js'

/** Un turno entero: `aciertos` cartas acertadas y `pasos` pasadas, y el tiempo hasta el final. */
function jugarTurno(partida, aciertos = 2, pasos = 1) {
  assert.ok(partida.enviar({ tipo: 'comenzar' }))
  partida.vencer()
  for (let i = 0; i < aciertos + pasos; i++) {
    const { carta } = partida.vista()
    assert.ok(partida.enviar({ tipo: i < aciertos ? 'acierto' : 'paso', carta: carta.n }))
  }
  partida.vencer()
  assert.equal(partida.vista().fase, 'resumen')
  assert.ok(partida.enviar({ tipo: 'seguir' }))
}

for (const pistas of Object.keys(PISTAS)) {
  for (const [n, turnos] of [[2, 1], [12, 3]]) {
    test(`partida entera: ${pistas}, ${n} jugadores, ${turnos} turnos cada uno`, () => {
      const partida = simular(motor, { jugadores: jugadoresDePrueba(n), opciones: { pistas, turnos }, semilla: n + turnos })
      const esperados = Object.fromEntries(partida.jugadores.map((j) => [j.id, 0]))
      const orden = []
      const salidas = new Map() // por mazo y nivel
      for (let i = 0; !partida.terminada; i++) {
        const { quien, turno, ultimo } = partida.vista()
        orden.push(quien)
        assert.equal(turno, i + 1)
        assert.equal(ultimo, i === n * turnos - 1)
        const aciertos = i % 4
        esperados[quien] += aciertos
        const nivel = partida.jugadores.find((j) => j.id === quien).nivel
        assert.ok(partida.enviar({ tipo: 'comenzar' }))
        assert.equal(partida.vista().carta, null)
        partida.vencer()
        for (let c = 0; c <= aciertos; c++) {
          const { carta } = partida.vista()
          assert.ok(PISTAS[pistas].includes(carta.mazo))
          assert.ok(mazos[carta.mazo][nivel].includes(carta.texto), `${carta.texto} no es del nivel ${nivel}`)
          const banco = `${carta.mazo}.${nivel}`
          salidas.set(banco, [...(salidas.get(banco) ?? []), carta.texto])
          if (c < aciertos) assert.ok(partida.enviar({ tipo: 'acierto', carta: carta.n }))
        }
        partida.vencer()
        assert.equal(partida.vista().acertadas.length, aciertos)
        assert.ok(partida.enviar({ tipo: 'seguir' }))
      }
      assert.equal(orden.length, n * turnos)
      assert.deepEqual(orden, orden.map((_, i) => partida.jugadores[i % n].id))
      assert.deepEqual(partida.puntuaciones, esperados)
      // Ninguna carta se repite mientras quede alguna sin salir en su mazo y nivel.
      for (const [banco, textos] of salidas) {
        const [mazo, nivel] = banco.split('.')
        assert.equal(new Set(textos).size, Math.min(textos.length, mazos[mazo][nivel].length), banco)
      }
    })
  }
}

test('peques y niños, 75 segundos; jóvenes y adultos, 60', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4]), opciones: { turnos: 1 } })
  for (const segundos of [75, 75, 60, 60]) {
    assert.equal(partida.vista().segundos, segundos)
    partida.enviar({ tipo: 'comenzar' })
    assert.equal(partida.vista().plazo.total, 3000)
    partida.vencer()
    assert.equal(partida.vista().plazo.fin, partida.ahora + segundos * 1000)
    partida.vencer()
    partida.enviar({ tipo: 'seguir' })
  }
  assert.ok(partida.terminada)
})

test('para un peque, todas las cartas llevan dibujo, también en mezcla y tarareando', () => {
  for (const pistas of ['mezcla', 'tararear']) {
    const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 1]), opciones: { pistas } })
    partida.enviar({ tipo: 'comenzar' })
    partida.vencer()
    for (let i = 0; i < 40; i++) {
      const { carta } = partida.vista()
      assert.match(carta.texto, /^\p{Extended_Pictographic}/u)
      partida.enviar({ tipo: 'paso', carta: carta.n })
    }
  }
})

test('las acciones fuera de sitio, repetidas o tardías no hacen nada', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 2]) })
  for (const tipo of ['jugar', 'acierto', 'paso', 'tiempo', 'seguir', 'inventada', undefined]) partida.ignora({ tipo })
  partida.enviar({ tipo: 'comenzar' })
  for (const tipo of ['comenzar', 'jugar', 'acierto', 'seguir']) partida.ignora({ tipo, carta: 1 })
  partida.vencer()
  partida.ignora({ tipo: 'tiempo' })
  partida.ignora({ tipo: 'acierto' })
  partida.ignora({ tipo: 'acierto', carta: '1' })
  assert.ok(partida.enviar({ tipo: 'acierto', carta: 1 }))
  partida.ignora({ tipo: 'acierto', carta: 1 }) // la misma carta no puntúa dos veces
  partida.ignora({ tipo: 'paso', carta: 1 })
  partida.esperar(60_000)
  partida.ignora({ tipo: 'acierto', carta: 2 }) // ya se ha acabado el tiempo
  partida.vencer()
  partida.ignora({ tipo: 'acierto', carta: 2 })
  assert.deepEqual(partida.puntuaciones, { j1: 1, j2: 0 })
})

test('el resumen recoge lo acertado y lo pasado, y el estado sobrevive a JSON a mitad', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([3, 3]) })
  jugarTurno(partida, 3, 2)
  partida.enviar({ tipo: 'comenzar' })
  partida.vencer()
  const copia = JSON.parse(JSON.stringify(partida.estado))
  assert.deepEqual(copia, partida.estado)
  assert.deepEqual(motor.vistaDe(copia, null), partida.vista())
  assert.ok(!('salidas' in partida.vista()))
  assert.deepEqual([partida.vista().acertadas, partida.vista().pasadas], [[], []])
  assert.equal(partida.toca, null)
})

test('opciones raras: se quedan en lo razonable', () => {
  const partida = simular(motor, { opciones: { turnos: 99, pistas: 'telepatía' } })
  assert.deepEqual(partida.estado.opciones, { pistas: 'palabras', turnos: 3 })
})

// ── Inclinación ──
// Postura en la frente: apaisado hacia un lado (beta 0, gamma ±90) o hacia el otro, o en vertical (beta 90).
// `tumbar(g)` inclina la pantalla g grados hacia el techo (negativo: hacia el suelo).
const POSTURAS = {
  'apaisado, borde izquierdo arriba': (g) => (g > 0 ? { beta: 0, gamma: 90 - g } : { beta: 180, gamma: -90 - g }),
  'apaisado, borde derecho arriba': (g) => (g > 0 ? { beta: 0, gamma: -90 + g } : { beta: 180, gamma: 90 + g }),
  'en vertical': (g) => ({ beta: 90 - g, gamma: 0 }),
}

for (const [nombre, tumbar] of Object.entries(POSTURAS)) {
  test(`inclinación, ${nombre}: abajo es acierto, arriba es paso, con histéresis y pausa`, () => {
    for (const g of [-60, -20, 0, 20, 60]) assert.ok(Math.abs(elevacion(tumbar(g)) - g) < 0.001, `elevación ${g}`)
    let memoria = sinReferencia()
    let ahora = 0
    const gestos = []
    const leer = (g, paso = 100) => {
      ahora += paso
      const r = detectar(memoria, { ...tumbar(g), giroPantalla: 0 }, ahora)
      memoria = r.memoria
      if (r.gesto) gestos.push(r.gesto)
    }
    for (const g of [0, 3, -10, -30]) leer(g)
    assert.deepEqual(gestos, [])
    for (const g of [-45, -70, -45, -25, -50]) leer(g) // sin volver a recto no cuenta otra vez
    assert.deepEqual(gestos, ['acierto'])
    leer(0, PAUSA)
    leer(50)
    assert.deepEqual(gestos, ['acierto', 'paso'])
    leer(0)
    leer(-50, 10) // demasiado seguido
    assert.deepEqual(gestos, ['acierto', 'paso'])
    leer(-50, PAUSA)
    assert.deepEqual(gestos, ['acierto', 'paso', 'acierto'])
  })
}

test('inclinación: la postura inicial es la referencia, sin lecturas malas ni disparo nada más empezar', () => {
  let r = detectar(sinReferencia(), { beta: null, gamma: null }, 0)
  assert.equal(r.memoria.referencia, null)
  r = detectar(sinReferencia(), POSTURAS['en vertical'](25), 0)
  assert.ok(Math.abs(r.memoria.referencia - 25) < 0.001)
  assert.equal(detectar(r.memoria, POSTURAS['en vertical'](-20), 1000).gesto, 'acierto')
  // Si al acabar la cuenta está tumbado en la mesa, no dispara solo.
  r = detectar(sinReferencia(), { beta: 0, gamma: 0 }, 0)
  assert.equal(r.gesto, null)
  assert.equal(detectar(r.memoria, { beta: 0, gamma: 0 }, 5000).gesto, null)
})

test('inclinación: hacia dónde girar el texto con el giro bloqueado', () => {
  assert.equal(giroParaLeer({ beta: 0, gamma: 90 }), -90)
  assert.equal(giroParaLeer({ beta: 0, gamma: -90 }), 90)
  assert.equal(giroParaLeer({ beta: 180, gamma: 80 }), 90)
  assert.equal(giroParaLeer({ beta: 90, gamma: 0 }), null)
  assert.equal(giroParaLeer({}), null)
})

test('el resumen enseña la carta sin contestar y se puede cambiar cada carta entre acierto y paso', () => {
  const p = simular(motor, { jugadores: jugadoresDePrueba(2), opciones: { pistas: 'palabras', turnos: 1 }, semilla: 7 })
  p.enviar({ tipo: 'comenzar' })
  p.vencer()
  p.enviar({ tipo: 'acierto', carta: p.vista().carta.n })
  p.enviar({ tipo: 'acierto', carta: p.vista().carta.n })
  p.enviar({ tipo: 'paso', carta: p.vista().carta.n })
  const enPantalla = p.vista().carta.texto
  p.vencer()
  const v = p.vista()
  assert.equal(v.fase, 'resumen')
  assert.equal(v.sinContestar, enPantalla)
  assert.equal(v.carta, null)
  assert.ok(!v.acertadas.includes(enPantalla) && !v.pasadas.includes(enPantalla))
  assert.deepEqual(p.puntuaciones, { j1: 2, j2: 0 })

  const [primera, segunda] = v.acertadas
  assert.ok(p.enviar({ tipo: 'cambiar', lista: 'acertadas', i: 0 }))
  assert.deepEqual(p.vista().acertadas, [segunda])
  assert.deepEqual(p.vista().pasadas, [...v.pasadas, primera])
  assert.deepEqual(p.puntuaciones, { j1: 1, j2: 0 })
  assert.ok(p.enviar({ tipo: 'cambiar', lista: 'pasadas', i: 1 }))
  assert.deepEqual(p.puntuaciones, { j1: 2, j2: 0 })

  p.ignora({ tipo: 'cambiar', lista: 'acertadas', i: 5 })
  p.ignora({ tipo: 'cambiar', lista: 'acertadas', i: -1 })
  p.ignora({ tipo: 'cambiar', lista: 'otra', i: 0 })
  p.ignora({ tipo: 'cambiar', lista: 'pasadas' })
  p.enviar({ tipo: 'seguir' })
  assert.equal(p.vista().sinContestar, null)
  p.ignora({ tipo: 'cambiar', lista: 'acertadas', i: 0 }) // fuera del resumen
})
