import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'
import motor, { letrasDe, SEGUNDOS, VENTANA } from './motor.js'

const sala = (niveles, opciones = {}, semilla = 1) =>
  simular(motor, { jugadores: jugadoresDePrueba(niveles), modo: 'sala', opciones, semilla })
const mesa = (niveles, opciones = {}, semilla = 1) =>
  simular(motor, { jugadores: jugadoresDePrueba(niveles), modo: 'mesa', opciones, semilla })

/** Seis respuestas que empiezan por la letra de la ronda (distintas para cada `sufijo`). */
const buenas = (letra, sufijo = '') => Array.from({ length: 6 }, (_, i) => `${letra}ona${i}${sufijo}`)

const escribirTodo = (partida, id, respuestas) => respuestas.forEach((texto, i) => texto && partida.enviar({ tipo: 'escribir', i, texto }, id))

function revisarTodo(partida) {
  for (let cat = 0; cat < 6; cat++) {
    assert.equal(partida.estado.fase, 'revision')
    assert.equal(partida.enviar({ tipo: 'seguir', cat }, 'j1', { anfitrion: true }), true)
  }
}

for (const niveles of [[4, 1], [4, 1, 2], [2, 2], [3, 4, 3, 4, 2, 1, 4, 3, 2, 1, 4, 4]]) {
  test(`partida entera en sala con niveles ${niveles}`, () => {
    const p = sala(niveles, { rondas: 5 }, niveles.length)
    const letras = []
    for (let ronda = 1; ronda <= 5; ronda++) {
      const { letra, categorias, ids } = p.estado
      letras.push(letra)
      assert.equal(categorias.length, 6)
      assert.deepEqual(categorias.map((c) => c.d), Math.max(...niveles) <= 2 ? [1, 1, 1, 2, 2, 2] : [1, 1, 2, 2, 3, 3])
      for (const id of [...ids].reverse()) escribirTodo(p, id, buenas(letra, id))
      p.vencer()
      revisarTodo(p)
      assert.equal(p.estado.fase, 'resumen')
      p.enviar({ tipo: 'seguir', ronda }, 'j1', { anfitrion: true })
    }
    assert.ok(p.terminada)
    assert.equal(new Set(letras).size, 5, 'sin repetir letra')
    assert.ok(Object.values(p.puntuaciones).every((x) => x === 300))
  })
}

test('las letras siguen al menor nivel sin contar a los peques', () => {
  assert.deepEqual(letrasDe(1), letrasDe(2))
  assert.ok(!letrasDe(2).includes('H') && letrasDe(3).includes('H') && !letrasDe(3).includes('Z') && letrasDe(4).includes('Z'))
  for (let semilla = 1; semilla < 40; semilla++) {
    assert.ok(letrasDe(2).includes(sala([4, 1, 2], {}, semilla).estado.letra))
    assert.ok(letrasDe(3).includes(sala([4, 1, 3], {}, semilla).estado.letra))
  }
})

test('obligatorias según el nivel, y ¡Basta! solo con ellas rellenas', () => {
  const p = sala([1, 2, 3, 4])
  const { letra } = p.estado
  assert.deepEqual(['j1', 'j2', 'j3', 'j4'].map((id) => p.vista(id).obligatorias), [3, 3, 5, 6])
  const con = (n) => buenas(letra).map((x, i) => (i < n ? x : ''))
  p.ignora({ tipo: 'basta', respuestas: con(2) }, 'j2')
  p.ignora({ tipo: 'basta', respuestas: con(4) }, 'j3')
  p.ignora({ tipo: 'basta', respuestas: con(5) }, 'j4')
  p.ignora({ tipo: 'basta', respuestas: con(6).map((x, i) => (i === 1 ? 'ñu' : x)) }, 'j4')
  p.ignora({ tipo: 'basta', respuestas: 'todo' }, 'j1')
  p.ignora({ tipo: 'basta', respuestas: con(6) }, 'nadie')
  p.esperar(5000)
  assert.ok(p.enviar({ tipo: 'basta', respuestas: con(3) }, 'j2'))
  assert.equal(p.estado.fin, p.ahora + 10_000)
  assert.equal(p.vista('j1').basta, 'j2')
  assert.equal(p.vista('j1').total, 10_000)
  p.ignora({ tipo: 'basta', respuestas: con(6) }, 'j4')
  p.ignora({ tipo: 'escribir', i: 0, texto: `${letra}x` }, 'j2') // quien ha cortado ya no escribe
  assert.ok(p.enviar({ tipo: 'escribir', i: 0, texto: `${letra}x` }, 'j1'))
  p.ignora({ tipo: 'tiempo' }) // antes de hora, no
  p.vencer()
  assert.equal(p.estado.fase, 'revision')
})

test('sin ¡Basta!, la ronda se cierra a los 90 s; la anfitriona puede cerrarla antes', () => {
  const p = sala([4, 4])
  assert.equal(motor.plazo(p.estado).fin, p.ahora + 90_000)
  p.ignora({ tipo: 'forzar' }, 'j2')
  p.vencer()
  assert.equal(p.estado.fase, 'revision')
  const q = sala([4, 4])
  assert.ok(q.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true }))
  assert.equal(q.estado.fase, 'revision')
})

test('nadie ve lo que escriben los demás hasta la revisión', () => {
  const p = sala([4, 3, 2])
  escribirTodo(p, 'j1', buenas(p.estado.letra, 'secreto1'))
  escribirTodo(p, 'j2', buenas(p.estado.letra, 'secreto2'))
  for (const id of ['j2', 'j3', null]) assert.ok(!JSON.stringify(p.vista(id)).includes('secreto1'), String(id))
  for (const id of ['j1', 'j3', null]) assert.ok(!JSON.stringify(p.vista(id)).includes('secreto2'), String(id))
  assert.ok(p.vista('j1').mias[0].includes('secreto1'))
})

test('puntuación: única 10, repetida 5, vacía o sin la letra 0, y +5 por decir ¡Basta!', () => {
  const p = sala([4, 4, 4, 4])
  const L = p.estado.letra
  escribirTodo(p, 'j2', [`${L}asa`, 'ñu'])
  escribirTodo(p, 'j3', [` ${L}ÁSA `, `${L}o`])
  assert.ok(p.enviar({ tipo: 'basta', respuestas: buenas(L) }, 'j1'))
  p.vencer()
  assert.deepEqual(p.vista('j4').lista.map((r) => [r.estado, r.puntos]), [['unica', 10], ['repetida', 5], ['repetida', 5], ['vacia', 0]])
  p.enviar({ tipo: 'seguir', cat: 0 }, 'j1', { anfitrion: true })
  assert.deepEqual(p.vista('j4').lista.map((r) => r.estado), ['unica', 'letra', 'unica', 'vacia'])
  for (let cat = 1; cat < 6; cat++) p.enviar({ tipo: 'seguir', cat }, 'j1', { anfitrion: true })
  assert.deepEqual(p.vista('j4').ganados, { j1: 65, j2: 5, j3: 15, j4: 0 })
  assert.equal(p.vista('j4').bono, 'j1')
  assert.deepEqual(p.puntuaciones, { j1: 65, j2: 5, j3: 15, j4: 0 })
})

test('protestas: hace falta más de la mitad de los demás, se pueden retirar y quitan el bono', () => {
  const p = sala([4, 4, 4, 4, 4])
  const L = p.estado.letra
  assert.ok(p.enviar({ tipo: 'basta', respuestas: buenas(L) }, 'j1'))
  p.vencer()
  const j1 = () => p.vista('j2').lista[0]
  p.ignora({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j1') // la propia, no
  p.ignora({ tipo: 'protestar', id: 'j2', cat: 0 }, 'j3') // vacía: ya vale 0
  p.ignora({ tipo: 'protestar', id: 'j1', cat: 1 }, 'j2') // de otra categoría
  p.enviar({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j2')
  p.enviar({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j3')
  assert.equal(j1().puntos, 10, '2 de 4 no es más de la mitad')
  p.enviar({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j4')
  assert.equal(j1().puntos, 0)
  p.enviar({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j4')
  assert.equal(j1().puntos, 10)
  p.enviar({ tipo: 'protestar', id: 'j1', cat: 0 }, 'j4')
  revisarTodo(p)
  assert.equal(p.estado.bono, null)
  assert.equal(p.puntuaciones.j1, 50)
})

test('acciones fuera de fase, de quien no toca o raras: ignoradas; y el estado sobrevive a JSON', () => {
  const p = sala([4, 2])
  for (const accion of [{ tipo: 'seguir', cat: 0 }, { tipo: 'protestar', id: 'j1', cat: 0 }, { tipo: 'comenzar' }]) p.ignora(accion, 'j1')
  for (const accion of [{ i: 6, texto: 'a' }, { i: -1, texto: 'a' }, { i: 0.5, texto: 'a' }, { i: 0, texto: 5 }]) p.ignora({ tipo: 'escribir', ...accion }, 'j1')
  p.enviar({ tipo: 'escribir', i: 0, texto: 'x'.repeat(100) }, 'j1')
  assert.equal(p.vista('j1').mias[0].length, 30)
  p.ignora({ tipo: 'escribir', i: 1, texto: 'a' }, 'nadie')
  const copia = JSON.parse(JSON.stringify(p.estado))
  assert.deepEqual(motor.vistaDe(copia, 'j1'), p.vista('j1'))
  p.vencer()
  p.ignora({ tipo: 'seguir', cat: 0 }, 'j2')
  assert.ok(!p.enviar({ tipo: 'seguir', cat: 3 }, 'j1', { anfitrion: true }), 'un toque atrasado no salta categorías')
  revisarTodo(p)
  p.ignora({ tipo: 'seguir', ronda: 1 }, 'j2')
})

test('en mesa: turnos con el tiempo de cada nivel y lectura para los peques', () => {
  for (const niveles of [[1, 2, 3, 4], [4, 4]]) {
    const p = mesa(niveles)
    assert.ok(p.vista().categoria.t && p.vista().letra)
    p.ignora({ tipo: 'dicho', turno: 0 })
    assert.ok(p.enviar({ tipo: 'comenzar' }))
    for (let i = 0; i < niveles.length; i++) {
      const nivel = p.estado.niveles[p.vista().quien]
      if (nivel === 1) {
        assert.equal(p.vista().fase, 'lectura')
        p.ignora({ tipo: 'dicho', turno: p.vista().turno })
        p.enviar({ tipo: 'leido' })
      }
      assert.equal(p.vista().fase, 'turno')
      assert.equal(p.vista().total, SEGUNDOS[nivel] * 1000)
      p.ignora({ tipo: 'tiempo' })
      p.ignora({ tipo: 'dicho', turno: p.vista().turno - 1 })
      p.enviar({ tipo: 'dicho', turno: p.vista().turno })
    }
    assert.ok(Object.values(p.puntuaciones).every((x) => x === 1))
  }
})

for (const [niveles, fallos] of [[[4, 1], 10], [[3, 2, 1, 4, 4, 2, 3, 1, 2, 4, 3, 4], 15], [[4, 4, 4], 6]]) {
  test(`partida entera en mesa con niveles ${niveles} y ${fallos} fallos`, () => {
    const p = mesa(niveles, { fallos }, fallos)
    const facil = Math.min(...niveles)
    for (let n = 1; n <= fallos; n++) {
      const { categoria, letra } = p.vista()
      assert.ok(facil > 2 || categoria.d <= facil)
      assert.ok(letra)
      p.enviar({ tipo: 'comenzar' })
      if (p.estado.fase === 'lectura') p.vencer()
      const quien = p.vista().quien
      if (n % 2) p.vencer()
      else p.enviar({ tipo: 'novale', turno: p.vista().turno })
      assert.equal(p.vista().fallos, n)
      assert.equal(p.vista().motivo, n % 2 ? 'tiempo' : 'novale')
      p.enviar({ tipo: 'seguir', turno: p.vista().turno })
      if (n < fallos) assert.notEqual(p.vista().quien, quien)
    }
    assert.ok(p.terminada)
  })
}

test('sala: quien dirige cambia letra o categorías hasta que alguien conteste, y reinicia el tiempo', () => {
  const p = sala([4, 2, 3], { rondas: 3 }, 5)
  const { letra, categorias, fin } = p.estado
  assert.ok(p.vista('j2').cambio > p.ahora)
  p.ignora({ tipo: 'cambiar', que: 'letra' }, 'j2')
  p.ignora({ tipo: 'cambiar', que: 'otra' }, 'j1', { anfitrion: true })
  p.esperar(4000)
  assert.ok(p.enviar({ tipo: 'cambiar', que: 'letra' }, 'j1', { anfitrion: true }))
  assert.notEqual(p.estado.letra, letra)
  assert.ok(letrasDe(3).includes(p.estado.letra))
  assert.deepEqual(p.estado.letrasUsadas, [letra, p.estado.letra])
  assert.ok(p.estado.fin > fin, 'el tiempo vuelve a empezar')
  assert.equal(p.vista('j2').letra, p.estado.letra, 'todos ven la letra nueva')
  assert.ok(p.enviar({ tipo: 'cambiar', que: 'categorias' }, 'j1', { anfitrion: true }))
  assert.equal(p.estado.categorias.length, 6)
  assert.deepEqual(p.estado.categorias.map((c) => c.d), categorias.map((c) => c.d))
  assert.ok(p.estado.categorias.every((c) => !categorias.some((o) => o.t === c.t)), 'categorías nuevas')
  // En cuanto alguien contesta, ya no.
  assert.ok(p.enviar({ tipo: 'escribir', i: 0, texto: `${p.estado.letra}a` }, 'j2'))
  assert.equal(p.vista('j1').cambio, null)
  p.ignora({ tipo: 'cambiar', que: 'letra' }, 'j1', { anfitrion: true })
})

test('sala: pasados unos segundos ya no se puede cambiar', () => {
  const p = sala([4, 2], {}, 3)
  p.esperar(VENTANA)
  p.ignora({ tipo: 'cambiar', que: 'letra' }, 'j1', { anfitrion: true })
  p.ignora({ tipo: 'cambiar', que: 'categorias' }, 'j1', { anfitrion: true })
})

test('mesa: en la presentación se cambia la letra o la categoría sin repetir letras, y no cuenta como fallo', () => {
  const p = mesa([4, 2, 1], { fallos: 10 }, 9)
  const vistas = new Set([p.estado.letra])
  const { categoria } = p.estado
  for (let i = 0; i < 5; i++) {
    assert.ok(p.enviar({ tipo: 'cambiar', que: 'letra' }))
    assert.ok(!vistas.has(p.estado.letra), 'letra repetida')
    vistas.add(p.estado.letra)
  }
  assert.ok(p.enviar({ tipo: 'cambiar', que: 'categorias' }))
  assert.notEqual(p.estado.categoria.t, categoria.t)
  assert.equal(p.estado.fallos, 0)
  assert.equal(p.estado.fase, 'presentar')
  p.ignora({ tipo: 'cambiar', que: 'raro' })
  p.enviar({ tipo: 'comenzar' })
  p.ignora({ tipo: 'cambiar', que: 'letra' }) // ya en turno
})
