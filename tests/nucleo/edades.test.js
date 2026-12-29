import assert from 'node:assert/strict'
import { test } from 'node:test'
import { avisoDeEdad, buscarJuego, edadMinima, JUEGOS } from '../../js/juegos/registro.js'

const gente = (...niveles) => niveles.map((nivel, i) => ({ nombre: ['Ada', 'Leo', 'Inés'][i], nivel }))

test('edad mínima de cada juego en cada modo', () => {
  const desde7 = JUEGOS.flatMap((j) => j.modos.filter((m) => edadMinima(j, m) === 7).map((m) => `${j.id}/${m}`))
  assert.deepEqual(desde7.sort(), [
    'basta/sala', 'emojis/mesa', 'emojis/sala', 'farol/mesa', 'farol/sala', 'impostor/mesa', 'impostor/sala', 'lobos/mesa',
    'lobos/sala', 'pista/mesa', 'pista/sala', 'telefono/mesa', 'telefono/sala', 'verdades/mesa', 'verdades/sala',
  ])
  for (const j of JUEGOS) for (const m of j.modos) assert.ok([4, 7].includes(edadMinima(j, m)), `${j.id}/${m}`)
  assert.equal(edadMinima(buscarJuego('basta'), 'mesa'), 4)
  assert.equal(edadMinima({}, 'sala'), 4, 'un juego nuevo que no diga nada vale para peques')
})

test('el aviso solo sale con peques y en un juego desde 7 años', () => {
  const impostor = buscarJuego('impostor')
  assert.equal(avisoDeEdad(impostor, 'mesa', gente(4, 2)), '')
  assert.equal(avisoDeEdad(buscarJuego('patata'), 'mesa', gente(4, 1)), '')
  assert.equal(avisoDeEdad(buscarJuego('basta'), 'mesa', gente(4, 1)), '')
  assert.match(avisoDeEdad(buscarJuego('basta'), 'sala', gente(1, 4)), /desde 7 años\. Ada puede formar equipo .*quitar su ficha/)
  assert.match(avisoDeEdad(impostor, 'mesa', gente(1, 4)), /Ada puede formar equipo .*quitad su ficha del grupo\.$/)
  assert.match(avisoDeEdad(impostor, 'mesa', gente(1, 4, 1)), /Ada e Inés pueden formar equipo .*quitad sus fichas del grupo\.$/)
})
