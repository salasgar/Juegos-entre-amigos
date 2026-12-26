import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { borrar, borrarTodo, guardar, leer, suscribir, usarAlmacenamiento } from '../../js/nucleo/almacen.js'
import { crearAzar } from '../../js/nucleo/azar.js'
import { clasificar, ganadores, sumarALaVelada } from '../../js/nucleo/clasificacion.js'
import { COLORES, colorTexto, crearPerfil, EMOJIS, paraMotor } from '../../js/nucleo/jugadores.js'
import { crearMemoria } from '../../js/nucleo/memoria.js'
import { nivelDeEdad, nivelDelGrupo } from '../../js/nucleo/niveles.js'
import { BANCOS, pedirPregunta } from '../../js/nucleo/preguntas.js'
import { segundosRestantes } from '../../js/nucleo/temporizador.js'
import { empiezaPor, enumerar, iguales, normalizar, plural, separarEmoji } from '../../js/nucleo/texto.js'
import { decir } from '../../js/nucleo/voz.js'
import { ctxDePrueba, jugadoresDePrueba } from '../ayuda/simulador.js'

/** Un localStorage de mentira. */
function almacenFalso(datos = {}) {
  const mapa = new Map(Object.entries(datos))
  return {
    get length() { return mapa.size },
    key: (i) => [...mapa.keys()][i] ?? null,
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
    mapa,
  }
}

beforeEach(() => usarAlmacenamiento(almacenFalso()))

test('niveles: la edad da el nivel', () => {
  for (const [edad, nivel] of [[3, 1], [6, 1], [7, 2], [11, 2], [12, 3], [17, 3], [18, 4], [90, 4], ['8', 2], ['', 4], [null, 4]]) {
    assert.equal(nivelDeEdad(edad), nivel, `edad ${edad}`)
  }
})

test('niveles: el del grupo es el menor, y se puede no contar a los peques', () => {
  const grupo = jugadoresDePrueba([4, 1, 3])
  assert.equal(nivelDelGrupo(grupo), 1)
  assert.equal(nivelDelGrupo(grupo, { desde: 2 }), 3)
  assert.equal(nivelDelGrupo(jugadoresDePrueba([1, 1]), { desde: 2 }), 1)
})

test('azar: la misma semilla da lo mismo; barajar no pierde ni cambia nada', () => {
  const [a, b] = [crearAzar(7), crearAzar(7)]
  assert.deepEqual(Array.from({ length: 20 }, () => a.entero(100)), Array.from({ length: 20 }, () => b.entero(100)))
  const lista = [1, 2, 3, 4, 5, 6, 7, 8]
  const barajada = a.barajar(lista)
  assert.deepEqual(lista, [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual([...barajada].sort(), lista)
  const veces = [0, 0, 0, 0]
  for (let i = 0; i < 4000; i++) veces[a.entero(4)]++
  veces.forEach((v) => assert.ok(v > 850 && v < 1150, `reparto desigual: ${veces}`))
})

test('memoria: no repite hasta haber servido el 70 % del banco', () => {
  const { elegir } = crearMemoria()
  const azar = crearAzar(3)
  const lista = Array.from({ length: 20 }, (_, i) => `elemento ${i}`)
  const servidos = Array.from({ length: 200 }, () => elegir(azar, 'b', lista))
  servidos.forEach((e, i) => assert.ok(!servidos.slice(Math.max(0, i - 14), i).includes(e), `repetido en ${i}`))
  assert.equal(new Set(servidos).size, 20)
})

test('memoria: varios a la vez, distintos; si se piden más de los que hay, todos', () => {
  const { elegir } = crearMemoria()
  const azar = crearAzar(3)
  const lista = [{ id: 'a' }, { id: 'b' }, { t: 'c' }, 'd']
  for (let i = 0; i < 30; i++) assert.equal(new Set(elegir(azar, 'b', lista, 3)).size, 3)
  assert.equal(elegir(azar, 'b', lista, 9).length, 4)
  assert.equal(elegir(azar, 'uno', ['solo']), 'solo')
  assert.equal(elegir(azar, 'uno', ['solo']), 'solo')
  assert.equal(elegir(azar, 'nada', []), undefined)
})

test('texto: normalizar, comparar y empezar por una letra', () => {
  assert.equal(normalizar('  ¡Canción   de CUÑA, güey! '), 'cancion de cuña guey')
  assert.ok(iguales('El Murciélago.', 'el murcielago'))
  assert.ok(!iguales('caña', 'cana'))
  assert.ok(!iguales('', ' '))
  assert.ok(empiezaPor('Árbol', 'a'))
  assert.ok(empiezaPor('¡Ñu!', 'Ñ') && !empiezaPor('Ñu', 'N') && !empiezaPor('Nube', 'Ñ'))
  assert.ok(!empiezaPor('hola', ''))
})

test('texto: emojis, listas y plurales', () => {
  assert.deepEqual(separarEmoji('🐦 animales que vuelan'), { emoji: '🐦', texto: 'animales que vuelan' })
  assert.deepEqual(separarEmoji('👨‍👩‍👧 tu familia'), { emoji: '👨‍👩‍👧', texto: 'tu familia' })
  assert.deepEqual(separarEmoji('✏️ lápices'), { emoji: '✏️', texto: 'lápices' })
  assert.deepEqual(separarEmoji('3 gatos'), { emoji: '', texto: '3 gatos' })
  assert.equal(enumerar(['Ana', 'Leo', 'Inés']), 'Ana, Leo e Inés')
  assert.equal(enumerar(['Ana', 'Hielo']), 'Ana y Hielo')
  assert.equal(enumerar(['Ana']), 'Ana')
  assert.deepEqual([plural(1, 'punto'), plural(0, 'punto'), plural(2, 'vez', 'veces')], ['1 punto', '0 puntos', '2 veces'])
})

test('almacén: guarda, avisa, y borra solo lo suyo', () => {
  const falso = almacenFalso({ ajeno: '1' })
  usarAlmacenamiento(falso)
  let avisos = 0
  const callar = suscribir('x', () => avisos++)
  assert.ok(guardar('x', { a: 1 }))
  assert.deepEqual(leer('x'), { a: 1 })
  assert.ok(falso.mapa.has('ja.x'))
  borrar('x')
  assert.equal(leer('x', 'nada'), 'nada')
  callar()
  guardar('x', 2)
  guardar('y', 3)
  assert.equal(avisos, 2)
  borrarTodo()
  assert.deepEqual([...falso.mapa.keys()], ['ajeno'])
})

test('almacén: lleno, prohibido o estropeado, no falla', () => {
  usarAlmacenamiento({ ...almacenFalso(), setItem() { throw new Error('lleno') } })
  assert.equal(guardar('x', [1]), false)
  assert.deepEqual(leer('x'), [1])
  usarAlmacenamiento({ get length() { throw new Error('prohibido') }, getItem() { throw new Error('prohibido') } })
  assert.equal(leer('x', 5), 5)
  borrarTodo()
  usarAlmacenamiento(almacenFalso({ 'ja.x': '{a medias' }))
  assert.equal(leer('x', 5), 5)
})

test('jugadores: nivel por la edad, avatares sin repetir y sin la edad para los motores', () => {
  const grupo = []
  for (let i = 0; i < 12; i++) grupo.push(crearPerfil({ nombre: `  Jugador   ${i} `, edad: 5 + i * 4 }, grupo))
  assert.equal(new Set(grupo.map((j) => j.color)).size, 12)
  assert.equal(new Set(grupo.map((j) => j.emoji)).size, 12)
  assert.equal(new Set(grupo.map((j) => j.id)).size, 12)
  assert.equal(grupo[0].nombre, 'Jugador 0')
  assert.equal(grupo[0].nivel, 1)
  assert.ok(crearPerfil({ nombre: 'Uno más' }, grupo).color)
  assert.deepEqual(Object.keys(paraMotor(grupo[0])).sort(), ['color', 'emoji', 'id', 'nivel', 'nombre'])
  assert.equal(new Set([...COLORES, ...EMOJIS]).size, 24)
})

test('el texto encima de un color se lee: contraste de 4,5 o más', () => {
  const luz = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
  for (const color of [...COLORES, '#FF5A5F', '#9B7BFF', '#000000', '#FFFFFF']) {
    const [a, b] = [luz(color), luz(colorTexto(color))].sort((x, y) => y - x)
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${color}: ${((a + 0.05) / (b + 0.05)).toFixed(2)}`)
  }
})

test('clasificación: empates, ganadores y copas', () => {
  const grupo = jugadoresDePrueba(4)
  const puntos = { j1: 3, j2: 5, j3: 5, j4: 0 }
  assert.deepEqual(clasificar(grupo, puntos).map((f) => [f.jugador.id, f.puesto]), [['j2', 1], ['j3', 1], ['j1', 3], ['j4', 4]])
  assert.deepEqual(ganadores(grupo, puntos).map((j) => j.id), ['j2', 'j3'])
  assert.deepEqual(ganadores(grupo, {}), [])
  assert.deepEqual(ganadores(grupo.slice(0, 1), { j1: 4 }), [])
  let velada = sumarALaVelada({ partidas: 0, copas: {} }, grupo, puntos)
  velada = sumarALaVelada(velada, grupo.slice(0, 2), { j1: 1, j2: 0 })
  assert.equal(velada.partidas, 2)
  assert.deepEqual(Object.entries(velada.copas).map(([id, c]) => [id, c.copas]), [['j1', 1], ['j2', 1], ['j3', 1], ['j4', 0]])
})

test('cuenta atrás: 5, 4, 3, 2, 1 y 0 solo al acabar', () => {
  assert.deepEqual([5000, 4999, 4000, 1, 0, -50].map((falta) => segundosRestantes(1000 + falta, 1000)), [5, 5, 4, 1, 0, 0])
})

test('preguntas: del nivel, tema y dificultad pedidos, con las opciones barajadas y la correcta bien señalada', () => {
  const ctx = ctxDePrueba({ semilla: 4 })
  const posiciones = new Set()
  for (let i = 0; i < 60; i++) {
    const q = pedirPregunta({ nivel: 3, tema: 'mundo', d: 2, ctx })
    const original = BANCOS.mundo[3].find((x) => x.p === q.p)
    assert.equal(q.d, 2)
    assert.equal(q.opciones[q.correcta], original.o[0])
    assert.deepEqual([...q.opciones].sort(), [...original.o].sort())
    posiciones.add(q.correcta)
  }
  assert.equal(posiciones.size, 4)
})

test('preguntas: sin tema, uno cualquiera; si se agotan las de esa dificultad, valen otras', () => {
  const ctx = ctxDePrueba()
  const bancos = { mundo: { 1: [1, 2, 3].map((d) => ({ p: `¿${d}?`, o: ['a', 'b', 'c', 'd'], d })) }, arte: { 1: [] } }
  const evitar = []
  for (let i = 0; i < 3; i++) evitar.push(pedirPregunta({ nivel: 1, d: 2, ctx, evitar, bancos }).p)
  assert.equal(evitar[0], '¿2?')
  assert.equal(new Set(evitar).size, 3)
  assert.equal(pedirPregunta({ nivel: 1, d: 2, tema: 'arte', ctx, evitar, bancos }).p, '¿2?')
  assert.ok(new Set(Array.from({ length: 60 }, () => pedirPregunta({ nivel: 2, ctx }).tema)).size >= 5)
})

test('voz: sin voz también acaba, y una lectura corta a la anterior', async () => {
  globalThis.__pruebas = { vozMs: 5 }
  const primera = decir('hola')
  const segunda = decir('🐦')
  assert.deepEqual(await Promise.all([primera, segunda, decir('adiós')]), [false, false, true])
  delete globalThis.__pruebas
})
