import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { lobosPara } from './motor.js'

const manda = { anfitrion: true }
const jugar = (n, modo = 'sala', semilla = 1, opciones = {}) => simular(motor, { jugadores: jugadoresDePrueba(n), modo, opciones, semilla })
const con = (p, papel) => p.estado.ids.filter((id) => p.estado.papeles[id] === papel && p.estado.vivos.includes(id))
const seguir = (p) => p.enviar({ tipo: 'seguir' }, 'j1', manda)

/** Nadie sabe de otro más de lo que le toca. */
function sinSecretos(p) {
  const { papeles, ids, fase, salidas } = p.estado
  if (['final', 'fin'].includes(fase)) return
  assert.equal(p.vista().papel, null)
  for (const id of ids) {
    const v = p.vista(id)
    assert.equal(v.papel, papeles[id])
    assert.equal(v.papeles, undefined)
    assert.equal(v.elegidos, undefined)
    assert.deepEqual(v.fuera.map((f) => f.id), salidas.map((s) => s.id))
    if (papeles[id] !== 'lobo') assert.deepEqual([v.manada, v.manadaElige ?? []], [[], []])
    if (papeles[id] !== 'vidente') assert.deepEqual([v.vistos ?? [], v.esLobo ?? null], [[], null])
    if (fase === 'voto') assert.equal(v.votos, undefined)
  }
}

/** Una noche en la que cada uno hace lo que diga `que` ({ papel: id }) o, si no, lo primero que pueda. */
function noche(p, que = {}) {
  assert.equal(p.estado.fase, 'noche')
  for (const de of [...p.estado.vivos]) {
    const id = p.toca?.id ?? de
    const v = p.vista(id)
    const a = que[p.estado.papeles[id]] ?? v.vivos.find((x) => !v.prohibidos.includes(x))
    assert.ok(p.enviar({ tipo: 'elegir', id: a }, id), `${id} (${v.papel}) → ${a}`)
    if (p.estado.fase === 'noche') sinSecretos(p)
    p.enviar({ tipo: 'listo' }, id)
  }
  assert.equal(p.estado.fase, 'amanecer')
}

function dia(p, fuera) {
  seguir(p)
  assert.equal(p.estado.fase, 'debate')
  p.enviar({ tipo: 'votar' }, 'j1', manda)
  if (p.estado.modo === 'mesa') return p.enviar({ tipo: 'echar', id: fuera })
  for (const de of [...p.estado.vivos]) {
    sinSecretos(p)
    p.enviar({ tipo: 'votar', id: de === fuera || !fuera ? 'nadie' : fuera }, de)
  }
}

test('cuántos lobos, y siempre una vidente, una guardia y gente del pueblo', () => {
  assert.deepEqual([5, 6, 7, 9, 10, 12].map(lobosPara), [1, 1, 2, 2, 3, 3])
  for (let n = 5; n <= 12; n++) {
    const p = jugar(n, 'sala', n)
    assert.deepEqual([con(p, 'lobo').length, con(p, 'vidente').length, con(p, 'guardia').length], [lobosPara(n), 1, 1])
  }
})

for (const modo of ['mesa', 'sala']) {
  for (const n of [5, 8, 12]) {
    test(`gana el pueblo si echa a los lobos (${modo}, ${n})`, () => {
      const p = jugar(n, modo, n)
      while (p.estado.fase !== 'final') {
        noche(p)
        if (p.estado.ganan) { seguir(p); break }
        dia(p, con(p, 'lobo')[0])
        seguir(p)
      }
      assert.equal(p.estado.ganan, 'pueblo')
      const { papeles } = p.vista('j1')
      seguir(p)
      assert.ok(p.terminada)
      for (const [id, papel] of Object.entries(papeles)) assert.equal(p.puntuaciones[id], papel === 'lobo' ? 0 : 1)
    })

    test(`ganan los lobos si no los pillan (${modo}, ${n})`, () => {
      const p = jugar(n, modo, n + 20)
      let vueltas = 0
      while (p.estado.fase !== 'final') {
        assert.ok(vueltas++ < 60)
        noche(p)
        if (!p.estado.ganan) dia(p, null)
        seguir(p)
      }
      assert.equal(p.estado.ganan, 'lobos')
      for (const id of p.estado.ids) assert.equal(p.puntuaciones[id], p.estado.papeles[id] === 'lobo' ? 1 : 0)
    })
  }
}

test('la primera noche no se va nadie; después, la guardia salva, pero no dos noches seguidas a la misma persona', () => {
  const p = jugar(8, 'sala', 3)
  noche(p)
  assert.equal(p.vista().sale, null)
  dia(p, null)
  seguir(p)
  const [presa] = con(p, 'pueblo')
  noche(p, { lobo: presa, guardia: presa })
  assert.equal(p.vista().sale, null)
  assert.ok(p.estado.vivos.includes(presa))
  dia(p, null)
  seguir(p)
  const [guardia] = con(p, 'guardia')
  assert.ok(p.vista(guardia).prohibidos.includes(presa))
  p.ignora({ tipo: 'elegir', id: presa }, guardia)
  noche(p, { lobo: presa })
  assert.equal(p.vista().sale, presa)
  p.enviar({ tipo: 'seguir' }, 'j1', manda)
  p.enviar({ tipo: 'votar' }, 'j1', manda)
  p.ignora({ tipo: 'votar', id: 'nadie' }, presa) // ya no vota
})

test('la vidente descubre la verdad y la recuerda; los lobos ven lo que elige su manada', () => {
  const p = jugar(8, 'sala', 9)
  const [vidente] = con(p, 'vidente')
  const [uno, otro] = con(p, 'lobo')
  p.enviar({ tipo: 'elegir', id: uno }, vidente)
  assert.equal(p.vista(vidente).esLobo, true)
  p.ignora({ tipo: 'elegir', id: otro }, vidente)
  assert.deepEqual(p.vista(uno).manada.sort(), [uno, otro].sort())
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  dia(p, null)
  seguir(p)
  assert.deepEqual(p.vista(vidente).vistos, [{ id: uno, lobo: true }])
  p.ignora({ tipo: 'elegir', id: otro }, uno)
  const [presa] = con(p, 'pueblo')
  p.enviar({ tipo: 'elegir', id: presa }, uno)
  assert.deepEqual(p.vista(otro).manadaElige, [{ de: uno, a: presa }])
})

test('forzar cierra la noche y el voto, y solo el anfitrión; con empate no se va nadie', () => {
  const p = jugar(5, 'sala', 2)
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  seguir(p)
  p.enviar({ tipo: 'votar' }, 'j1', manda)
  p.enviar({ tipo: 'votar', id: 'j2' }, 'j1')
  p.enviar({ tipo: 'votar', id: 'j1' }, 'j2')
  p.ignora({ tipo: 'votar', id: 'j3' }, 'j3')
  p.ignora({ tipo: 'votar', id: 'j9' }, 'j3')
  p.ignora({ tipo: 'forzar' }, 'j3')
  p.enviar({ tipo: 'forzar' }, 'j1', manda)
  assert.equal(p.estado.fase, 'expulsion')
  assert.equal(p.vista().sale, null)
  assert.deepEqual(p.vista().votos, { j1: 'j2', j2: 'j1' })
})

test('si se sigue sin esperar y ningún lobo ha elegido, se elige por ellos: la partida siempre acaba', () => {
  for (let semilla = 1; semilla <= 20; semilla++) {
    const p = jugar(12, 'sala', semilla)
    for (let i = 0; !p.estado.ganan; i++) {
      assert.ok(i < 12, 'no acaba')
      p.enviar({ tipo: 'forzar' }, 'j1', manda)
      const { sale, papeles } = p.estado
      if (i === 0) assert.equal(sale, null) // la primera noche los lobos no salen
      else assert.ok(sale && papeles[sale] !== 'lobo')
      seguir(p)
      if (p.estado.ganan) break
      p.enviar({ tipo: 'votar' }, 'j1', manda)
      p.enviar({ tipo: 'forzar' }, 'j1', manda)
      seguir(p)
    }
    assert.equal(p.estado.ganan, 'lobos')
  }
})

test('el tiempo de hablar abre la votación; sin límite, no hay plazo', () => {
  const p = jugar(5, 'mesa', 2, { debate: 2 })
  noche(p)
  seguir(p)
  assert.equal(p.vista().plazo.total, 120_000)
  p.ignora({ tipo: 'tiempo' })
  p.vencer()
  assert.equal(p.estado.fase, 'voto')
  const q = jugar(5, 'mesa', 2, { debate: 0 })
  noche(q)
  seguir(q)
  assert.equal(motor.plazo(q.estado), null)
  q.ignora({ tipo: 'tiempo' })
})
