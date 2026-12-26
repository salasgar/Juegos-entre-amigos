import assert from 'node:assert/strict'
import { test } from 'node:test'
import parejas from '../../../datos/impostor.js'
import { normalizar } from '../../nucleo/texto.js'
import { ctxDePrueba, jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor from './motor.js'

const ANFITRION = { anfitrion: true }

/** Todos los textos y claves que hay en una vista. */
function piezas(x) {
  if (Array.isArray(x)) return x.flatMap(piezas)
  if (x && typeof x === 'object') return Object.entries(x).flatMap(([k, v]) => [k, ...piezas(v)])
  return [x]
}

/** Antes del resultado, nadie puede saber por su vista qué palabra tienen los demás ni quién es el impostor. */
function sinSecretos(partida) {
  const { ids, palabras, impostor } = partida.estado
  const formas = ids.map((id) => {
    const vista = partida.vista(id)
    const ajena = id === impostor ? palabras.comun : palabras.impostor
    assert.equal(vista.palabra, id === impostor ? palabras.impostor : palabras.comun)
    for (const pieza of piezas(vista)) assert.ok(!String(pieza).includes(ajena) && pieza !== 'impostor', `${id} ve «${pieza}»`)
    return JSON.stringify(Object.keys(vista))
  })
  assert.equal(new Set(formas).size, 1, 'la vista del impostor tiene la misma forma que las demás')
  const comun = JSON.stringify(partida.vista())
  assert.ok(!comun.includes(palabras.comun) && !comun.includes(palabras.impostor) && !comun.includes('"impostor"'))
}

/** Juega una ronda en la que cada uno vota a quien diga `voto(id, estado)`. */
function jugarRonda(partida, voto) {
  const { ids, opciones, modo } = partida.estado
  const orden = modo === 'mesa' ? ids : [...ids].reverse()
  assert.equal(partida.estado.fase, 'palabra')
  for (const id of orden) {
    sinSecretos(partida)
    if (modo === 'mesa') assert.deepEqual(partida.toca, { id, privado: true })
    assert.ok(partida.enviar({ tipo: 'listo' }, id))
  }
  for (let tanda = 1; tanda <= opciones.tandas; tanda++) {
    assert.equal(partida.toca, null)
    assert.deepEqual([partida.estado.fase, partida.vista().tanda], ['pistas', tanda])
    sinSecretos(partida)
    assert.ok(partida.enviar({ tipo: 'seguir' }, modo === 'mesa' ? null : ids[0], ANFITRION))
  }
  for (const id of orden) {
    assert.equal(partida.estado.fase, 'voto')
    sinSecretos(partida)
    if (modo === 'mesa') assert.deepEqual(partida.toca, { id, privado: true })
    assert.ok(partida.enviar({ tipo: 'votar', id: voto(id, partida.estado) }, id))
  }
  assert.equal(partida.estado.fase, 'resultado')
}

const seguir = (partida) => partida.enviar({ tipo: 'seguir' }, partida.estado.modo === 'mesa' ? null : 'j1', ANFITRION)

for (const modo of ['mesa', 'sala']) {
  for (const n of [3, 6, 12]) {
    test(`una partida entera en ${modo} con ${n} jugadores`, () => {
      const partida = simular(motor, { jugadores: jugadoresDePrueba(n), modo, semilla: n, opciones: { rondas: 4 } })
      const esperados = Object.fromEntries(partida.jugadores.map((j) => [j.id, 0]))
      const empiezan = []
      for (let ronda = 1; ronda <= 4; ronda++) {
        const { impostor, ids, palabras } = partida.estado
        assert.equal(partida.vista().ronda, ronda)
        assert.equal(ids.filter((id) => partida.vista(id).palabra === palabras.impostor).length, 1, 'un impostor, y solo uno')
        empiezan.push(partida.vista().empieza)
        // Aciertan j2 y el impostor, que se vota a sí mismo; los demás votan a otro.
        const otro = ids.find((id) => id !== impostor)
        jugarRonda(partida, (id) => (id === 'j2' || id === impostor ? impostor : otro))
        for (const id of new Set(['j2', impostor])) esperados[id] += 1
        const vista = partida.vista('j1')
        assert.equal(vista.impostor, impostor)
        assert.deepEqual(vista.palabras, palabras)
        assert.deepEqual([...vista.aciertan].sort(), [...new Set(['j2', impostor])].sort())
        assert.deepEqual(vista.puntos, esperados)
        assert.ok(seguir(partida))
      }
      assert.ok(partida.terminada)
      assert.deepEqual(partida.puntuaciones, esperados)
      const { ids } = partida.estado
      empiezan.forEach((id, i) => assert.equal(id, ids[(ids.indexOf(empiezan[0]) + i) % n], 'va rotando quien empieza'))
    })
  }
}

test('en sala el voto se puede cambiar hasta que votan todos', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  seguir(partida)
  seguir(partida)
  partida.enviar({ tipo: 'votar', id: 'j2' }, 'j1')
  partida.enviar({ tipo: 'votar', id: 'j3' }, 'j1')
  assert.equal(partida.vista('j1').miVoto, 'j3')
  assert.deepEqual(partida.vista('j2').hanVotado, ['j1'])
  assert.ok(!JSON.stringify(partida.vista('j2')).includes('"miVoto":"j3"'))
  partida.enviar({ tipo: 'votar', id: 'j1' }, 'j2')
  partida.enviar({ tipo: 'votar', id: 'j1' }, 'j3')
  assert.deepEqual(partida.vista().votos, { j1: 'j3', j2: 'j1', j3: 'j1' })
  partida.ignora({ tipo: 'votar', id: 'j2' }, 'j1')
})

test('solo el anfitrión puede cerrar una fase, y quien no ha votado no puntúa', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(4), modo: 'sala' })
  partida.ignora({ tipo: 'forzar' }, 'j2')
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION))
  partida.ignora({ tipo: 'seguir' }, 'j2')
  seguir(partida)
  seguir(partida)
  const { impostor } = partida.estado
  partida.enviar({ tipo: 'votar', id: impostor }, 'j3')
  partida.ignora({ tipo: 'forzar' }, 'j3')
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION))
  assert.deepEqual(partida.vista().votos, { j3: impostor })
  assert.deepEqual(partida.puntuaciones, { j1: 0, j2: 0, j3: 1, j4: 0 })
  partida.ignora({ tipo: 'seguir' }, 'j2')
})

test('ignora lo que no toca y los datos raros', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  for (const accion of [{ tipo: 'votar', id: 'j1' }, { tipo: 'seguir' }, { tipo: 'otra' }, { tipo: 'destapar' }]) partida.ignora(accion, 'j1')
  partida.ignora({ tipo: 'listo' }, null)
  partida.enviar({ tipo: 'listo' }, 'j1')
  partida.ignora({ tipo: 'listo' }, 'j1')
  partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  partida.ignora({ tipo: 'repasar', id: 'j2' }, 'j1')
  seguir(partida)
  seguir(partida)
  for (const id of ['nadie', undefined, null, 3, 'constructor', {}]) partida.ignora({ tipo: 'votar', id }, 'j1')
})

test('en mesa se puede volver a mirar la palabra propia durante las pistas', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3) })
  for (const id of ['j1', 'j2', 'j3']) partida.enviar({ tipo: 'listo' }, id)
  const { palabra } = partida.vista('j2')
  partida.enviar({ tipo: 'repasar', id: 'j2' })
  assert.deepEqual(partida.toca, { id: 'j2', privado: true })
  assert.equal(partida.vista('j2').repasa, true)
  assert.equal(partida.vista('j2').palabra, palabra)
  partida.ignora({ tipo: 'seguir' })
  partida.enviar({ tipo: 'listo' }, 'j2')
  assert.equal(partida.toca, null)
  assert.equal(partida.vista().fase, 'pistas')
})

test('el nivel de las palabras: el del grupo sin contar a los peques, o uno fijo', () => {
  const nivel = (niveles, opcion = 'grupo') => {
    const partida = simular(motor, { jugadores: jugadoresDePrueba(niveles), opciones: { nivel: opcion } })
    const { comun, impostor } = partida.estado.palabras
    return [1, 2, 3, 4].find((n) => parejas[n].some(({ a, b }) => [a, b].includes(comun) && [a, b].includes(impostor)))
  }
  assert.equal(nivel([4, 1, 3]), 3)
  assert.equal(nivel([1, 1, 1]), 1)
  assert.equal(nivel([4, 4, 4]), 4)
  assert.equal(nivel([4, 4, 2], 1), 1)
})

test('con el tiempo, todos son impostores alguna vez y las dos palabras de una pareja hacen de común', () => {
  const impostores = new Set()
  const comunes = new Set()
  for (let semilla = 1; semilla <= 60; semilla++) {
    const ctx = ctxDePrueba({ semilla })
    const estado = motor.crear({ jugadores: jugadoresDePrueba(4), opciones: motor.opcionesPorDefecto(), modo: 'sala' }, { ...ctx, elegir: (_, lista) => lista[0] })
    impostores.add(estado.impostor)
    comunes.add(normalizar(estado.palabras.comun))
  }
  assert.equal(impostores.size, 4)
  assert.equal(comunes.size, 2)
})
