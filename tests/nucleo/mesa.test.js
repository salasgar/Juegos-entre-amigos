import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crearMesa } from '../../js/mesa.js'
import { ctxDePrueba, jugadoresDePrueba } from '../ayuda/simulador.js'

// Un motor de juguete: cada jugador, en privado, dice un número; con un plazo de 30 ms que empieza al destaparse.
const motor = {
  id: 'juguete',
  opcionesPorDefecto: () => ({}),
  crear: ({ jugadores, modo }) => ({ modo, ids: jugadores.map((j) => j.id), dichos: {}, fin: null }),
  aplicar(e, a, ctx) {
    const toca = this.aQuienToca(e)?.id
    if (a.tipo === 'falla') throw new Error('a propósito')
    if (a.tipo === 'destapar' && a.de === toca) return { ...e, fin: ctx.ahora + 30 }
    if (a.tipo === 'decir' && a.de === toca) return { ...e, dichos: { ...e.dichos, [toca]: a.n }, fin: null }
    if (a.tipo === 'tarde') return { ...e, dichos: { ...e.dichos, [toca]: 0 }, fin: null }
    return e
  },
  vistaDe: (e, id) => ({ mio: e.dichos[id] ?? null }),
  aQuienToca(e) {
    const id = e.ids.find((x) => !(x in e.dichos))
    return id ? { id, privado: true } : null
  },
  plazo: (e) => (e.fin ? { fin: e.fin, accion: { tipo: 'tarde' } } : null),
  terminado: (e) => Object.keys(e.dichos).length === e.ids.length,
  puntuaciones: (e) => e.dichos,
}

const contexto = () => ({ ...ctxDePrueba(), ahora: Date.now() })
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

test('la cortina sale con cada jugador y las acciones salen a su nombre', () => {
  const jugadores = jugadoresDePrueba(2)
  let cambios = 0
  const mesa = crearMesa({ motor, jugadores, opciones: {}, contexto, alCambiar: () => cambios++ })
  assert.equal(mesa.pantalla().cortina, jugadores[0])
  mesa.destapar()
  assert.deepEqual(mesa.pantalla(), { yo: jugadores[0], vista: { mio: null } })
  mesa.enviar({ tipo: 'decir', n: 5, de: 'j2' }, 'j1') // el `de` de la vista no cuenta
  assert.equal(mesa.pantalla().cortina, jugadores[1])
  mesa.enviar({ tipo: 'nada' }, 'j2')
  mesa.destapar()
  mesa.enviar({ tipo: 'decir', n: 7 }, 'j2')
  assert.ok(mesa.terminada)
  assert.deepEqual(mesa.estado.dichos, { j1: 5, j2: 7 })
  assert.equal(cambios, 4)
  mesa.cerrar()
})

test('el plazo se cumple solo, y una partida guardada sigue donde estaba, con la cortina puesta', async () => {
  const jugadores = jugadoresDePrueba(2)
  const una = crearMesa({ motor, jugadores, opciones: {}, contexto })
  una.destapar()
  una.cerrar()
  await dormir(60)
  assert.deepEqual(una.estado.dichos, {}, 'cerrada, ya no hace nada')
  const otra = crearMesa({ motor, jugadores, opciones: {}, contexto, estado: JSON.parse(JSON.stringify(una.estado)) })
  assert.equal(otra.pantalla().cortina, jugadores[0])
  await dormir(30)
  assert.deepEqual(otra.estado.dichos, { j1: 0 })
  otra.cerrar()
})

test('si el motor falla, la partida sigue', (t) => {
  const errores = t.mock.method(console, 'error', () => {})
  const mesa = crearMesa({ motor, jugadores: jugadoresDePrueba(2), opciones: {}, contexto })
  const antes = mesa.estado
  mesa.enviar({ tipo: 'falla' })
  assert.equal(mesa.estado, antes)
  assert.equal(errores.mock.callCount(), 1)
  mesa.cerrar()
})
