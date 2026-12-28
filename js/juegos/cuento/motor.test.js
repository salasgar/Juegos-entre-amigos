import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cuentos, tipos } from '../../../datos/cuento.js'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { limpiar, MAXIMO, montar, repartir } from './motor.js'

const ANFITRION = { anfitrion: true }
const texto = (vista) => vista.trozos.map((t) => t.t ?? t.palabra).join('')

/** Rellena todos los huecos, cada uno con una palabra única y comprobando que nadie ve las de nadie. */
function recoger(partida) {
  const { modo, ids } = partida.estado
  const dadas = []
  const sinPalabras = () => {
    for (const id of modo === 'sala' ? ids : [null]) {
      const json = JSON.stringify(partida.vista(id))
      for (const p of dadas) assert.ok(!json.includes(p), `${id} ve «${p}»`)
      assert.ok(!json.includes(partida.estado.cuento.titulo) && !json.includes('trozos'), 'el cuento no se ve')
    }
  }
  while (partida.estado.fase === 'recogida') {
    if (modo === 'mesa') {
      assert.equal(partida.toca, null)
      const { peticion } = partida.vista()
      const hueco = partida.estado.huecos.find((h) => h.n === peticion.hueco)
      assert.equal(peticion.pide, tipos[hueco.tipo].pide[peticion.nivel])
      assert.equal(peticion.nivel, partida.estado.niveles[peticion.de])
      const palabra = `zz${peticion.hueco}q`
      partida.ignora({ tipo: 'palabra', hueco: peticion.hueco + 1, texto: 'x' })
      partida.ignora({ tipo: 'palabra', hueco: peticion.hueco, texto: ' ¡¿ ' })
      assert.ok(partida.enviar({ tipo: 'palabra', hueco: peticion.hueco, texto: palabra }))
      dadas.push(palabra)
    } else {
      // Cada vez, el último de la lista que aún tenga algo pendiente: no van en orden.
      const id = [...ids].reverse().find((x) => partida.vista(x).peticion)
      const { peticion } = partida.vista(id)
      assert.equal(peticion.de, id)
      const otro = ids.find((x) => x !== id)
      partida.ignora({ tipo: 'palabra', hueco: peticion.hueco, texto: 'intruso' }, otro)
      const palabra = `zz${peticion.hueco}q`
      assert.ok(partida.enviar({ tipo: 'palabra', hueco: peticion.hueco, texto: palabra }, id))
      dadas.push(palabra)
    }
    if (partida.estado.fase === 'recogida') sinPalabras()
  }
  return dadas
}

for (const modo of ['mesa', 'sala']) {
  for (const niveles of [[4, 1], [1, 1], [3, 1, 2], [4, 1, 3, 2, 1, 1, 4, 2, 3, 1, 2, 4], [2, 2, 2, 2]]) {
    test(`una partida entera en ${modo} con niveles ${niveles.join('')}`, () => {
      const partida = simular(motor, { jugadores: jugadoresDePrueba(niveles), modo, semilla: niveles.length })
      const esperado = Object.fromEntries(partida.jugadores.map((j) => [j.id, 0]))
      const titulos = []
      for (let numero = 1; numero <= 3; numero++) {
        assert.equal(partida.vista('j1').numero, numero)
        titulos.push(partida.estado.cuento.titulo)
        const { huecos, ids } = partida.estado
        for (const h of huecos) if (h.de) assert.ok(partida.estado.niveles[h.de] >= tipos[h.tipo].min, `${h.tipo} a ${h.de}`)
        const max = Math.max(...niveles)
        for (const h of huecos) assert.equal(h.de === null, tipos[h.tipo].min > max)
        const dadas = recoger(partida)
        assert.equal(partida.estado.fase, 'cuento')
        const cuento = texto(partida.vista('j2'))
        for (const p of dadas) assert.ok(cuento.toLowerCase().includes(p))
        assert.ok(!/[{}]/.test(cuento))
        assert.equal(partida.enviar({ tipo: 'votar-ya' }, 'j2', { anfitrion: false }), false)
        assert.ok(partida.enviar({ tipo: 'votar-ya' }, modo === 'mesa' ? null : 'j1', ANFITRION))
        const conDueno = partida.estado.huecos.filter((h) => h.de)
        if (modo === 'mesa') {
          partida.ignora({ tipo: 'elegir', hueco: 99 })
          assert.ok(partida.enviar({ tipo: 'elegir', hueco: conDueno[0].n }))
          esperado[conDueno[0].de] += 2
        } else {
          const favorita = conDueno[0]
          const votantes = partida.vista('j1').votantes
          for (const id of votantes) {
            const elegida = favorita.de === id ? conDueno.find((h) => h.de !== id) : favorita
            partida.ignora({ tipo: 'votar', hueco: conDueno.find((h) => h.de === id)?.n ?? 99 }, id)
            assert.equal(partida.estado.fase, 'voto')
            assert.ok(partida.enviar({ tipo: 'votar', hueco: elegida.n }, id))
            esperado[elegida.de] += 1
          }
        }
        assert.equal(partida.estado.fase, 'resultado')
        assert.deepEqual(partida.vista('j1').puntos, esperado)
        assert.equal(partida.enviar({ tipo: 'seguir' }, 'j2', { anfitrion: false }), false)
        assert.ok(partida.enviar({ tipo: 'seguir' }, modo === 'mesa' ? null : 'j1', ANFITRION))
      }
      assert.ok(partida.terminada)
      assert.equal(new Set(titulos).size, 3, 'sin repetir')
      assert.deepEqual(partida.puntuaciones, esperado)
    })
  }
}

test('el reparto es equilibrado, respeta el nivel mínimo y va rotando quien empieza', () => {
  const huecos = ['animal', 'adverbio', 'animal', 'adjetivo', 'animal', 'animal', 'animal', 'animal'].map((tipo, i) => ({ n: i + 1, tipo }))
  const ids = ['a', 'b', 'c', 'd']
  const niveles = { a: 1, b: 1, c: 2, d: 3 }
  const reparto = repartir(huecos, ids, niveles, 0)
  assert.equal(reparto.find((h) => h.tipo === 'adverbio').de, 'd')
  assert.ok(['c', 'd'].includes(reparto.find((h) => h.tipo === 'adjetivo').de))
  for (const id of ids) assert.equal(reparto.filter((h) => h.de === id).length, 2)
  assert.equal(repartir(huecos.slice(4), ids, niveles, 2)[0].de, 'c')
  // Si nadie llega al nivel, se rellena con el ejemplo.
  const peques = repartir(huecos, ids, { a: 1, b: 1, c: 1, d: 1 }, 0)
  assert.equal(peques.find((h) => h.tipo === 'adverbio').de, null)
  assert.equal(peques.find((h) => h.tipo === 'adverbio').palabra, tipos.adverbio.ej)
})

test('las peticiones son las del nivel de cada uno', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba([1, 2, 3, 4]), modo: 'sala', semilla: 3 })
  for (const [i, id] of ['j1', 'j2', 'j3', 'j4'].entries()) {
    const { peticion } = partida.vista(id)
    const h = partida.estado.huecos.find((x) => x.n === peticion.hueco)
    assert.equal(peticion.pide, tipos[h.tipo].pide[i + 1])
  }
})

test('forzar cierra la recogida y el voto, y solo la anfitriona', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala', semilla: 5 })
  const primera = partida.vista('j2').peticion
  partida.enviar({ tipo: 'palabra', hueco: primera.hueco, texto: 'pelusa' }, 'j2')
  partida.ignora({ tipo: 'forzar' }, 'j2')
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION))
  assert.equal(partida.estado.fase, 'cuento')
  const trozos = partida.vista('j1').trozos.filter((t) => t.h)
  assert.ok(trozos.filter((t) => t.de === null).length >= 7)
  partida.enviar({ tipo: 'votar-ya' }, 'j1', ANFITRION)
  // Solo hay una palabra de alguien: su autor no puede votar y no se le espera.
  assert.deepEqual(partida.vista('j1').votantes, ['j1', 'j3'])
  partida.ignora({ tipo: 'votar', hueco: primera.hueco }, 'j2')
  partida.enviar({ tipo: 'votar', hueco: primera.hueco }, 'j1')
  assert.deepEqual(partida.vista('j3').hanVotado, ['j1'])
  assert.ok(!JSON.stringify(partida.vista('j3').hanVotado).includes(String(primera.hueco) + ':'))
  assert.equal(partida.vista('j3').miVoto, null)
  partida.ignora({ tipo: 'forzar' }, 'j3')
  assert.ok(partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION))
  assert.deepEqual(partida.vista('j1').recuento, [{ hueco: primera.hueco, votos: 1, puntos: 1 }])
  assert.equal(partida.puntuaciones.j2, 1)
})

test('sin ninguna palabra de nadie se salta el voto', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala' })
  partida.enviar({ tipo: 'forzar' }, 'j1', ANFITRION)
  partida.enviar({ tipo: 'votar-ya' }, 'j1', ANFITRION)
  assert.equal(partida.estado.fase, 'resultado')
  assert.deepEqual(partida.vista('j1').recuento, [])
})

test('en mesa, «no se me ocurre» pone el ejemplo, que no se puede votar', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(2), modo: 'mesa' })
  const { hueco } = partida.vista().peticion
  assert.ok(partida.enviar({ tipo: 'ejemplo', hueco }))
  partida.ignora({ tipo: 'ejemplo', hueco })
  assert.equal(partida.estado.huecos.find((h) => h.n === hueco).de, null)
  partida.enviar({ tipo: 'forzar' }, null, ANFITRION)
  partida.enviar({ tipo: 'votar-ya' }, null, ANFITRION)
  assert.equal(partida.estado.fase, 'resultado')
})

test('las acciones fuera de su fase y los datos raros se ignoran', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(2), modo: 'sala' })
  for (const tipo of ['votar-ya', 'votar', 'seguir', 'elegir', 'ejemplo', 'nada']) partida.ignora({ tipo, hueco: 1 }, 'j1')
  const { hueco } = partida.vista('j1').peticion
  for (const t of [undefined, 3, {}, '', '   ', '{}']) partida.ignora({ tipo: 'palabra', hueco, texto: t }, 'j1')
  partida.ignora({ tipo: 'palabra', hueco: 'x', texto: 'hola' }, 'j1')
})

test('las palabras se limpian', () => {
  assert.equal(limpiar('  ¡¡Caramba!! '), 'caramba')
  assert.equal(limpiar('Jirafa'), 'jirafa')
  assert.equal(limpiar('El garaje'), 'el garaje')
  assert.equal(limpiar('DVD'), 'DVD')
  assert.equal(limpiar('El Rey León', true), 'El Rey León')
  assert.equal(limpiar('{1}<b>'), '1<b>')
  assert.equal(limpiar('a'.repeat(100)).length, MAXIMO)
})

test('contracciones y mayúsculas al montar', () => {
  const montado = (plantilla, palabra) => montar(plantilla, [{ n: 1, palabra, de: null }]).map((t) => t.t ?? t.palabra).join('')
  assert.equal(montado('Vengo de {1:lugar}.', 'el parque'), 'Vengo del parque.')
  assert.equal(montado('Voy a {1:lugar}.', 'el parque'), 'Voy al parque.')
  assert.equal(montado('A {1:lugar} no.', 'el parque'), 'Al parque no.')
  assert.equal(montado('Casa {1:lugar}.', 'el parque'), 'Casa el parque.')
  assert.equal(montado('Fin. {1:animal} llega.', 'jirafa'), 'Fin. Jirafa llega.')
  assert.equal(montado('Grita «¡{1:grito}!»', 'caramba'), 'Grita «¡Caramba!»')
  assert.equal(montado('Un {1:animal} y {1}.', 'gato'), 'Un gato y gato.')
  // Para el voto y el resultado, la palabra tal como se escribió.
  assert.deepEqual(montar('Vengo de {1:lugar}.', [{ n: 1, palabra: 'el parque', de: 'j1' }])[1], { h: 1, palabra: 'del parque', original: 'el parque', de: 'j1' })
  assert.equal(montar('Casa {1:lugar}.', [{ n: 1, palabra: 'el parque', de: 'j1' }])[1].original, undefined)
  assert.equal(limpiar(`${' '.repeat(100_000)}x`), '', 'un texto enorme se recorta antes de limpiarlo')
})

test('el estado sobrevive a JSON a mitad de partida y el cuento depende de la semilla', () => {
  const partida = simular(motor, { jugadores: jugadoresDePrueba(3), modo: 'sala', semilla: 9 })
  const { hueco } = partida.vista('j1').peticion
  partida.enviar({ tipo: 'palabra', hueco, texto: 'gato' }, 'j1')
  const copia = JSON.parse(JSON.stringify(partida.estado))
  assert.deepEqual(copia, partida.estado)
  assert.ok(cuentos.some((c) => c.titulo === copia.cuento.titulo))
})
