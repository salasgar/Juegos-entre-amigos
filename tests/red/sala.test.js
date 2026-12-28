// El anfitrión y los clientes de una sala, sin navegador y con un juego de mentira.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { crearAnfitrion } from '../../js/red/anfitrion.js'
import { crearCliente } from '../../js/red/cliente.js'
import { arreglarRepetidos, crearSala, esCodigo, limpiarCodigo, listaDeJugadores } from '../../js/red/sala.js'
import { calma, crearMundo } from './mundo.js'

// Cada uno escribe un número secreto; cuando están todos (o lo fuerza el anfitrión, o vence el plazo) gana el mayor.
const MOTOR = {
  id: 'mentira',
  opcionesPorDefecto: () => ({ segundos: 30, doble: false }),
  crear: ({ jugadores, opciones, modo }, ctx) => ({
    modo, opciones, ids: jugadores.map((j) => j.id), secretos: {}, orden: [], fin: ctx.ahora + opciones.segundos * 1000, fase: 'pensar',
  }),
  aplicar(e, a, ctx) {
    if (a.tipo === 'explotar') throw new Error('boom')
    if (e.fase === 'pensar' && a.tipo === 'poner' && a.de) {
      const secretos = { ...e.secretos, [a.de]: a.n }
      const todos = e.ids.every((id) => id in secretos)
      return { ...e, secretos, orden: [...e.orden, a.n], fase: todos ? 'ver' : 'pensar' }
    }
    if (e.fase === 'pensar' && a.tipo === 'forzar' && a.anfitrion) return { ...e, fase: 'ver' }
    if (e.fase === 'pensar' && a.tipo === 'tarde' && ctx.ahora >= e.fin) return { ...e, fase: 'ver' }
    if (e.fase === 'ver' && a.tipo === 'acabar' && a.anfitrion) return { ...e, fase: 'fin' }
    return e
  },
  vistaDe: (e, id) => ({ fase: e.fase, mio: e.secretos[id] ?? null, puestos: Object.keys(e.secretos).length, lista: [], todos: e.fase === 'ver' ? e.secretos : null }),
  aQuienToca: () => null,
  plazo: (e) => (e.fase === 'pensar' ? { fin: e.fin, accion: { tipo: 'tarde' } } : null),
  terminado: (e) => e.fase === 'fin',
  puntuaciones: (e) => e.secretos,
}

const perfil = (nombre, resto = {}) => ({ nombre, nivel: 4, color: '#F5822F', emoji: '🦊', edad: 40, ...resto })

/** Una copia local de las del anfitrión, en memoria. */
const crearCopia = () => {
  let guardada = null
  return { leer: () => guardada, guardar: (_, e) => { guardada = JSON.parse(JSON.stringify(e)); return true }, borrar: () => { guardada = null } }
}

// Un anfitrión con un plazo en marcha no dejaría acabar las pruebas.
const enMarcha = []
afterEach(() => enMarcha.splice(0).forEach((a) => a.parar()))

async function montar(nombres = ['Ana', 'Leo', 'Vera']) {
  const mundo = crearMundo()
  const copia = crearCopia()
  const pestanas = []
  for (let i = 0; i < nombres.length; i++) pestanas.push(await mundo.pestana(`u${i + 1}`))
  const codigo = await crearSala(pestanas[0])
  async function anfitriona(p = pestanas[0]) {
    const anfitrion = await crearAnfitrion({ ...p, codigo, cargarMotor: async (id) => (id === 'mentira' ? MOTOR : null), copia })
    enMarcha.push(anfitrion)
    return anfitrion
  }
  const anfitrion = await anfitriona()
  const clientes = pestanas.map((p) => crearCliente({ ...p, codigo }))
  await calma()
  for (const [i, c] of clientes.entries()) {
    c.entrar(perfil(nombres[i]))
    mundo.pasar(1000)
    await calma()
  }
  return { mundo, copia, codigo, pestanas, anfitriona, anfitrion, clientes, fotos: () => clientes.map((c) => c.foto()) }
}

test('los códigos: cuatro consonantes, y no se repiten mientras la sala esté viva', async () => {
  assert.equal(limpiarCodigo('  bc-dñf a'), 'BCDF')
  assert.equal(limpiarCodigo(undefined), '')
  assert.ok(esCodigo('BCDF') && !esCodigo('BCD') && !esCodigo('bcdf') && !esCodigo('BCDA'))
  const mundo = crearMundo()
  const a = await mundo.pestana('a')
  const letras = [...'BBBBBBBBCCCC']
  const azar = { elegir: () => letras.shift() }
  assert.equal(await crearSala({ ...a, azar }), 'BBBB')
  assert.equal(await crearSala({ ...a, azar }), 'CCCC', 'BBBB está ocupada')
  await a.transporte.escribir('salas/BBBB/jugadores/viejo', { nombre: 'Viejo' })
  mundo.pasar(13 * 3600_000)
  letras.push(...'BBBB')
  assert.equal(await crearSala({ ...a, azar }), 'BBBB', 'la caducada se aprovecha')
  assert.equal(await a.transporte.leer('salas/BBBB/jugadores'), null, 'y no quedan restos')
})

test('nombres, animales y colores repetidos: cambia quien llega después', () => {
  const lista = listaDeJugadores({
    b: { ...perfil('ana'), entro: 2 }, a: { ...perfil('Ana'), entro: 1 }, c: { ...perfil('Maximiliano IV'), color: '#5B8BF7', emoji: '🐼', entro: 3 },
    d: { ...perfil('Maximiliano IV'), color: 'rojo', emoji: '🐸', entro: 4 }, resto: { conectado: false },
  })
  assert.deepEqual(lista.map((j) => j.id), ['a', 'b', 'c', 'd'])
  const cambios = arreglarRepetidos(lista)
  assert.equal(cambios['b/nombre'], 'ana 2')
  assert.equal(cambios['d/nombre'], 'Maximiliano 2')
  assert.equal(cambios['b/emoji'], '🦁', 'ni el de Ana ni los de los demás')
  assert.ok(!Object.keys(cambios).some((k) => k.startsWith('a/') || k.startsWith('c/')))
  const arreglada = lista.map((j) => ({ ...j, ...Object.fromEntries(Object.entries(cambios).filter(([k]) => k.startsWith(`${j.id}/`)).map(([k, v]) => [k.split('/')[1], v])) }))
  assert.deepEqual(arreglarRepetidos(arreglada), {})
})

test('una partida entera: vestíbulo, vistas de cada uno, resultado y otra partida', async () => {
  const s = await montar()
  assert.deepEqual(s.fotos().map((f) => f.situacion), ['vestibulo', 'vestibulo', 'vestibulo'])
  assert.deepEqual(s.fotos().map((f) => f.esAnfitrion), [true, false, false])
  const { jugadores } = s.clientes[1].foto()
  assert.deepEqual(jugadores.map((j) => j.nombre), ['Ana', 'Leo', 'Vera'])
  assert.equal(new Set(jugadores.map((j) => j.emoji)).size, 3, 'los animales no se repiten')
  assert.ok(![...s.mundo.datos.values()].some((v) => v.includes('edad')) && ![...s.mundo.datos.keys()].some((k) => k.includes('edad')), 'la edad no viaja')

  await s.anfitrion.elegirJuego('mentira', { segundos: 20 })
  await calma()
  assert.equal(s.clientes[2].foto().publico.juego, 'mentira')
  s.anfitrion.empezar()
  await calma()
  for (const f of s.fotos()) {
    assert.equal(f.situacion, 'partida')
    assert.deepEqual(f.vista, { fase: 'pensar', mio: null, puestos: 0, lista: [], todos: null }, 'los vacíos y los nulos llegan')
    assert.deepEqual(f.publico.opciones, { segundos: 20, doble: false })
  }

  s.clientes[1].enviar({ tipo: 'poner', n: 7001 })
  await calma()
  assert.equal(s.clientes[1].foto().vista.mio, 7001)
  assert.equal(s.clientes[0].foto().vista.puestos, 1)
  assert.equal(await s.pestanas[0].transporte.leer(`salas/${s.codigo}/acciones`), null, 'las acciones atendidas se borran')
  for (const [ruta, valor] of s.mundo.datos) {
    if (valor.includes('7001')) assert.match(ruta, /\/(vistas\/u2|anfitrion)\//, 'el secreto solo está en su vista y en el estado')
  }

  // Suplantar a otro o al anfitrión no sirve: `de` y `anfitrion` los pone la plataforma.
  s.clientes[2].enviar({ tipo: 'forzar', anfitrion: true, de: 'u1' })
  await calma()
  assert.equal(s.clientes[2].foto().vista.fase, 'pensar')
  s.clientes[0].enviar({ tipo: 'forzar' })
  await calma()
  assert.deepEqual(s.clientes[2].foto().vista.todos, { u2: 7001 })
  s.clientes[0].enviar({ tipo: 'acabar' })
  await calma()
  for (const f of s.fotos()) {
    assert.equal(f.situacion, 'resultado')
    assert.deepEqual(f.publico.resultado, { puntuaciones: { u2: 7001 }, unidad: null })
    assert.equal(f.publico.velada.copas.u2.copas, 1)
    assert.equal(f.vista, null)
  }

  s.anfitrion.empezar()
  await calma()
  assert.equal(s.clientes[1].foto().vista.mio, null, 'la segunda empieza de cero')
  assert.equal(s.clientes[1].foto().publico.p, 2)
  s.anfitrion.terminarPartida()
  await calma()
  assert.deepEqual(s.fotos().map((f) => f.situacion), ['vestibulo', 'vestibulo', 'vestibulo'])
  assert.equal(s.clientes[1].foto().publico.velada.partidas, 1, 'una partida cortada no cuenta')
})

test('las acciones se atienden en orden; las de otra partida, las raras y las que fallan no hacen nada', async () => {
  const s = await montar()
  await s.anfitrion.elegirJuego('mentira')
  s.anfitrion.empezar()
  await calma()
  for (let n = 0; n < 20; n++) s.clientes[1].enviar({ tipo: 'poner', n })
  await calma()
  assert.deepEqual(s.copia.leer().estado.orden, [...Array(20).keys()])
  const antes = JSON.stringify(s.copia.leer().estado)
  const ruta = `salas/${s.codigo}/acciones`
  const t = s.pestanas[2].transporte
  await t.empujar(ruta, { de: 'u3', a: '{"tipo":"poner","n":1}', p: 99 })
  await t.empujar(ruta, { de: 'intruso', a: '{"tipo":"poner","n":1}', p: 1 })
  await t.empujar(ruta, { de: 'u3', a: '{mal', p: 1 })
  await t.empujar(ruta, { de: 'u3', a: '[]', p: 1 })
  await t.empujar(ruta, 'nada')
  const error = console.error
  console.error = () => {}
  await t.empujar(ruta, { de: 'u3', a: '{"tipo":"explotar"}', p: 1 })
  await calma()
  console.error = error
  assert.equal(JSON.stringify(s.copia.leer().estado), antes)
  assert.equal(await t.leer(ruta), null)
})

test('si la red rechaza un cambio, el siguiente lo vuelve a mandar entero', async () => {
  const s = await montar()
  await s.anfitrion.elegirJuego('mentira')
  await calma()
  s.anfitrion.parar()
  const real = s.pestanas[0].transporte
  let rechazar = false
  const transporte = { ...real, actualizar: (...args) => (rechazar ? ((rechazar = false), Promise.reject(new Error('rechazado'))) : real.actualizar(...args)) }
  const anfitrion = await s.anfitriona({ ...s.pestanas[0], transporte, reintentoMs: 30 })
  rechazar = true
  const error = console.error
  console.error = () => {}
  anfitrion.empezar()
  await calma()
  console.error = error
  assert.deepEqual(s.fotos().map((f) => f.situacion), ['vestibulo', 'vestibulo', 'vestibulo'], 'todavía no ha llegado nada')
  await new Promise((r) => setTimeout(r, 60))
  await calma()
  assert.deepEqual(s.fotos().map((f) => f.situacion), ['partida', 'partida', 'partida'], 'el reintento lo manda todo')
  s.clientes[1].enviar({ tipo: 'poner', n: 5 })
  await calma()
  assert.deepEqual(s.fotos().map((f) => f.situacion), ['partida', 'partida', 'partida'])
  assert.equal(s.clientes[1].foto().vista.mio, 5)
  assert.equal(s.clientes[2].foto().vista.puestos, 1)
})

test('el anfitrión recarga: la partida sigue donde estaba, con lo que llegó mientras', async () => {
  for (const conCopia of [true, false]) {
    const s = await montar()
    await s.anfitrion.elegirJuego('mentira')
    s.anfitrion.empezar()
    await calma()
    s.clientes[1].enviar({ tipo: 'poner', n: 5 })
    await calma()
    s.anfitrion.parar()
    s.pestanas[0].cerrar()
    await calma()
    assert.equal(s.clientes[1].foto().anfitrion.conectado, false, 'los demás ven que no está')
    s.clientes[2].enviar({ tipo: 'poner', n: 9 })
    await calma()
    if (!conCopia) s.copia.borrar() // sin nada guardado en el móvil, se recupera de la sala
    const vuelta = await s.mundo.pestana('u1')
    const ana = crearCliente({ ...vuelta, codigo: s.codigo })
    await s.anfitriona(vuelta)
    await calma()
    assert.equal(ana.foto().situacion, 'partida', 'vuelve a su sitio sin volver a entrar')
    assert.equal(ana.foto().vista.puestos, 2)
    assert.equal(s.clientes[1].foto().anfitrion.conectado, true)
    ana.enviar({ tipo: 'poner', n: 1 })
    await calma()
    assert.deepEqual(s.clientes[1].foto().vista.todos, { u1: 1, u2: 5, u3: 9 })
  }
})

test('el plazo vence en el anfitrión, también si ya había pasado al recargar', async () => {
  const s = await montar()
  await s.anfitrion.elegirJuego('mentira')
  s.anfitrion.empezar()
  await calma()
  s.anfitrion.parar()
  s.mundo.pasar(31_000)
  await s.anfitriona()
  await calma()
  assert.equal(s.clientes[1].foto().vista.fase, 'ver')
})

test('un jugador recarga, uno nuevo espera al vestíbulo, y a otro lo quitan', async () => {
  const s = await montar()
  await s.anfitrion.elegirJuego('mentira')
  s.anfitrion.empezar()
  await calma()

  s.pestanas[1].cerrar()
  await calma()
  assert.equal(s.clientes[0].foto().jugadores[1].conectado, false)
  const leo = crearCliente({ ...(await s.mundo.pestana('u2')), codigo: s.codigo })
  await calma()
  assert.equal(leo.foto().situacion, 'partida')
  assert.equal(s.clientes[0].foto().jugadores[1].conectado, true)

  const nueva = crearCliente({ ...(await s.mundo.pestana('u9')), codigo: s.codigo })
  await calma()
  assert.equal(nueva.foto().situacion, 'esperar-turno')
  s.anfitrion.terminarPartida()
  await calma()
  assert.equal(nueva.foto().situacion, 'fuera')
  nueva.entrar(perfil('Hugo'))
  await calma()
  assert.equal(nueva.foto().situacion, 'vestibulo')
  s.anfitrion.echar('u9')
  await calma()
  assert.equal(nueva.foto().situacion, 'echado')
  assert.equal(s.clientes[0].foto().jugadores.length, 3)

  leo.salir()
  await calma()
  assert.deepEqual(s.clientes[0].foto().jugadores.map((j) => j.nombre), ['Ana', 'Vera'])
  s.anfitrion.cerrarSala()
  await calma()
  assert.equal(s.clientes[2].foto().situacion, 'cerrada')
  const tarde = crearCliente({ ...(await s.mundo.pestana('u10')), codigo: s.codigo })
  await calma()
  assert.equal(tarde.foto().situacion, 'no-existe')
})

test('sin conexión se avisa, y al volver llega lo que se mandó', async () => {
  const s = await montar()
  await s.anfitrion.elegirJuego('mentira')
  s.anfitrion.empezar()
  await calma()
  s.pestanas[2].suceso('offline')
  s.clientes[2].enviar({ tipo: 'poner', n: 3 })
  await calma()
  assert.equal(s.clientes[2].foto().conectado, false)
  assert.equal(s.clientes[0].foto().jugadores[2].conectado, false)
  assert.equal(s.clientes[0].foto().vista.puestos, 0)
  s.pestanas[2].suceso('online')
  await calma()
  assert.equal(s.clientes[2].foto().conectado, true)
  assert.equal(s.clientes[0].foto().jugadores[2].conectado, true)
  assert.equal(s.clientes[2].foto().vista.mio, 3)
})

test('un aviso de caída que llega tarde no deja como desconectado a quien está dentro', async () => {
  const s = await montar()
  const otra = await s.mundo.pestana('u2') // la conexión vieja del mismo jugador
  await otra.transporte.escribir(`salas/${s.codigo}/jugadores/u2/conectado`, false)
  await calma()
  assert.equal(s.clientes[0].foto().jugadores[1].conectado, true)
  s.clientes[1].ausentarse() // irse a propósito sí cuenta
  await calma()
  assert.equal(s.clientes[0].foto().jugadores[1].conectado, false)
})
