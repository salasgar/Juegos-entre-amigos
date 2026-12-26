import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hojas, poner, tomar } from '../../js/red/arbol.js'
import { calma, crearMundo } from './mundo.js'

test('el árbol pone, toma y poda como Firebase', () => {
  let a = poner(null, 'salas/X/meta', { fase: 'vestibulo', juego: null, vacio: {} })
  assert.deepEqual(a, { salas: { X: { meta: { fase: 'vestibulo' } } } })
  const antes = a
  a = poner(a, 'salas/X/n', 0)
  assert.equal(tomar(a, 'salas/X/n'), 0)
  assert.equal(tomar(antes, 'salas/X/n'), null, 'no cambia el de antes')
  assert.equal(tomar(a, 'salas/X/meta/fase/mas'), null)
  assert.equal(tomar(a, 'salas/constructor'), null)
  assert.deepEqual(hojas(tomar(a, 'salas/X'), 'salas/X'), [['salas/X/meta/fase', 'vestibulo'], ['salas/X/n', 0]])
  assert.equal(poner(poner(a, 'salas/X/meta', null), 'salas/X/n', null), null, 'las ramas vacías desaparecen')
  assert.throws(() => poner(a, 'salas/X/lista', [1]))
  assert.throws(() => poner(a, 'salas/X/m', { a: undefined }))
  assert.throws(() => poner(a, 'salas/X/m', { 'a.b': 1 }))
})

test('lo que escribe una pestaña lo oyen todas, también la suya, sin repetir', async () => {
  const mundo = crearMundo()
  const [a, b] = [await mundo.pestana('a'), await mundo.pestana('b')]
  const oido = { a: [], b: [] }
  a.transporte.escuchar('salas/X/meta', (v) => oido.a.push(v))
  const dejar = b.transporte.escuchar('salas/X/meta', (v) => oido.b.push(v))
  assert.deepEqual(oido, { a: [], b: [] }, 'nunca avisa antes de devolver')
  await calma()
  await a.transporte.escribir('salas/X/meta', { fase: 'uno' })
  await calma()
  await b.transporte.actualizar('salas/X', { 'meta/fase': 'dos', otra: 1 })
  await calma()
  await a.transporte.escribir('salas/X/otra', 2)
  await calma()
  dejar()
  await a.transporte.escribir('salas/X/meta', null)
  await calma()
  assert.deepEqual(oido.a, [null, { fase: 'uno' }, { fase: 'dos' }, null])
  assert.deepEqual(oido.b, [null, { fase: 'uno' }, { fase: 'dos' }])
})

test('los hijos llegan una vez y en orden, también a quien llega después', async () => {
  const mundo = crearMundo()
  const a = await mundo.pestana('a')
  for (let i = 0; i < 5; i++) await a.transporte.empujar('salas/X/acciones', { i })
  await a.transporte.escribir('salas/X/meta', { creada: mundo.ahora })
  const b = await mundo.pestana('b')
  const oido = []
  b.transporte.escucharHijos('salas/X/acciones', (clave, v) => {
    oido.push(v.i)
    b.transporte.escribir(`salas/X/acciones/${clave}`, null)
  })
  await calma()
  mundo.pasar(1)
  await a.transporte.empujar('salas/X/acciones', { i: 5 })
  await calma()
  assert.deepEqual(oido, [0, 1, 2, 3, 4, 5])
  assert.equal(await a.transporte.leer('salas/X/acciones'), null)
})

test('al caerse se escribe lo previsto, y al volver sale lo que estaba esperando', async () => {
  const mundo = crearMundo()
  const [a, b] = [await mundo.pestana('a'), await mundo.pestana('b')]
  await a.transporte.escribir('salas/X/a/conectado', true)
  await a.transporte.alDesconectar('salas/X/a/conectado', false)
  const conexion = []
  a.transporte.escucharConexion((si) => conexion.push(si))
  await calma()
  a.suceso('offline')
  await calma()
  assert.equal(await b.transporte.leer('salas/X/a/conectado'), false)
  let llego = false
  a.transporte.escribir('salas/X/a/voto', 'b').then(() => { llego = true })
  await b.transporte.escribir('salas/X/b/voto', 'a')
  await calma()
  assert.equal(await a.transporte.leer('salas/X/a/voto'), 'b', 'lo suyo lo ve enseguida')
  assert.equal(await a.transporte.leer('salas/X/b/voto'), null)
  assert.equal(await b.transporte.leer('salas/X/a/voto'), null)
  assert.equal(llego, false)
  a.suceso('online')
  await calma()
  assert.equal(await b.transporte.leer('salas/X/a/voto'), 'b')
  assert.equal(await a.transporte.leer('salas/X/b/voto'), 'a')
  assert.equal(llego, true)
  assert.deepEqual(conexion, [true, false, true])
  a.suceso('offline')
  await calma()
  assert.equal(await b.transporte.leer('salas/X/a/conectado'), false)
})

test('al llegar se tiran las salas de hace más de 12 horas', async () => {
  const mundo = crearMundo()
  const a = await mundo.pestana('a')
  await a.transporte.escribir('salas/VVVV', { meta: { creada: mundo.ahora } })
  mundo.pasar(11 * 3600_000)
  await a.transporte.escribir('salas/NNNN', { meta: { creada: mundo.ahora } })
  mundo.pasar(2 * 3600_000)
  const b = await mundo.pestana('b')
  assert.equal(await b.transporte.leer('salas/VVVV'), null)
  assert.ok(await b.transporte.leer('salas/NNNN'))
  assert.ok(![...mundo.datos.keys()].some((k) => k.includes('VVVV')))
})
