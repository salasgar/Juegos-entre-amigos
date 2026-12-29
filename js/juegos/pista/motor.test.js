import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { motivoNoVale, raiz } from './motor.js'

const manda = { anfitrion: true }
const jugar = (cuantos, modo = 'sala', opciones = {}) => simular(motor, { jugadores: jugadoresDePrueba(cuantos), modo, opciones, semilla: 2 })
// Pistas que no se parecen a ninguna palabra del banco ni entre sí.
const PISTAS = ['zutano', 'quiosco', 'whisky', 'xilofón', 'yogur', 'jirafa', 'ñandú', 'kilo', 'güiro', 'hipo']

test('la misma pista, aunque cambie el plural, el género, las tildes o las mayúsculas', () => {
  for (const [a, b] of [['Árbol', 'arboles'], ['gato', 'Gata'], ['luz', 'LUZ'], ['flores', 'flor'], ['camión', 'camiones'], ['playa', 'playas']]) assert.equal(raiz(a), raiz(b), `${a}/${b}`)
  for (const [a, b] of [['mar', 'mal'], ['sol', 'sal'], ['pan', 'pez'], ['cama', 'camino'], ['casa', 'caso de'], ['rey', 'reina']]) assert.notEqual(raiz(a), raiz(b), `${a}/${b}`)
})

test('qué pistas no valen', () => {
  assert.equal(motivoNoVale('', 'Playa'), 'vacia')
  assert.equal(motivoNoVale('¡!', 'Playa'), 'vacia')
  assert.equal(motivoNoVale(3, 'Playa'), 'vacia')
  assert.equal(motivoNoVale('mucha arena', 'Playa'), 'larga')
  for (const p of ['playa', 'Playas', 'playero']) assert.equal(motivoNoVale(p, 'Playa'), 'familia', p)
  for (const p of ['arena', 'mar', 'sol', 'Benidorm']) assert.equal(motivoNoVale(p, 'Playa'), '', p)
  assert.equal(motivoNoVale('montañero', 'Montaña'), 'familia')
  assert.equal(motivoNoVale('sol', 'Orgullo'), '')
})

for (const modo of ['mesa', 'sala']) {
  for (const n of [3, 10]) {
    test(`partida entera, ${modo}, ${n} jugadores`, () => {
      const p = jugar(n, modo, { vueltas: 1 })
      const adivinan = []
      while (!p.terminada) {
        const { adivina, palabra } = p.estado
        adivinan.push(adivina)
        for (let i = 0; i < n - 1; i++) {
          assert.equal(p.vista(adivina).palabra, null)
          assert.ok(!JSON.stringify(p.vista(adivina)).includes(palabra), 'quien adivina no puede verla')
          const id = modo === 'mesa' ? p.toca.id : p.jugadores.map((j) => j.id).filter((x) => x !== adivina).reverse()[i]
          assert.equal(p.vista(id).palabra, palabra)
          assert.ok(p.enviar({ tipo: 'escribir', texto: PISTAS[i] }, id))
        }
        assert.equal(p.vista(adivina).quedan.length, n - 1)
        assert.ok(!('palabra' in p.vista(adivina)))
        p.enviar({ tipo: 'ver' }, 'j1', manda)
        p.enviar({ tipo: 'veredicto', acierta: true }, 'j1', manda)
        p.enviar({ tipo: 'seguir' }, 'j1', manda)
      }
      assert.deepEqual(adivinan, p.jugadores.map((j) => j.id))
      assert.ok(p.jugadores.every((j) => p.puntuaciones[j.id] === n + 1))
    })
  }
}

test('las repetidas se borran todas y no puntúan; si no acierta, no puntúa nadie', () => {
  const p = jugar(4)
  p.enviar({ tipo: 'escribir', texto: 'Zutano' }, 'j2')
  p.enviar({ tipo: 'escribir', texto: 'zutanos' }, 'j3')
  p.enviar({ tipo: 'escribir', texto: 'yogur' }, 'j4')
  assert.deepEqual(p.vista('j1').quedan, [{ de: 'j4', texto: 'yogur' }])
  assert.equal(p.vista('j1').borradas, 2)
  assert.ok(!JSON.stringify(p.vista('j1')).toLowerCase().includes('zutano'))
  p.enviar({ tipo: 'ver' }, 'j1', manda)
  p.ignora({ tipo: 'veredicto', acierta: true }, 'j2')
  p.enviar({ tipo: 'veredicto', acierta: true }, 'j1', manda)
  assert.deepEqual(p.puntuaciones, { j1: 2, j2: 0, j3: 0, j4: 1 })
  p.enviar({ tipo: 'seguir' }, 'j1', manda)
  p.ignora({ tipo: 'forzar' }, 'j3')
  p.enviar({ tipo: 'forzar' }, 'j1', manda) // nadie ha escrito
  p.enviar({ tipo: 'ver' }, 'j1', manda)
  p.enviar({ tipo: 'veredicto', acierta: false }, 'j1', manda)
  assert.deepEqual(p.puntuaciones, { j1: 2, j2: 0, j3: 0, j4: 1 })
})
