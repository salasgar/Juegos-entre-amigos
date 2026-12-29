// El transporte de Firebase y las reglas de la base de datos, sin Firebase: un doble del SDK (los mismos nombres y el
// mismo orden de argumentos que el SDK modular 13.5.1) sobre un árbol en memoria que hace cumplir database.rules.json.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, test } from 'node:test'
import { crearAnfitrion } from '../../js/red/anfitrion.js'
import { poner, tomar } from '../../js/red/arbol.js'
import { crearCliente } from '../../js/red/cliente.js'
import { crearSala } from '../../js/red/sala.js'
import { crearTransporteFirebase } from '../../js/red/transporte-firebase.js'
import impostor from '../../js/juegos/impostor/motor.js'
import { calma } from './mundo.js'

const { rules: REGLAS } = JSON.parse(readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8'))
const CONFIG = { apiKey: 'k', authDomain: 'x.firebaseapp.com', databaseURL: 'https://x.europe-west1.firebasedatabase.app', projectId: 'x', appId: 'a' }

// ── Las reglas: lo justo de su lenguaje, que es casi JavaScript ──

const partes = (ruta) => ruta.split('/').filter(Boolean)
const unir = (...trozos) => trozos.flatMap(partes).join('/')

function foto(arbol, ruta = '') {
  const valor = tomar(arbol, ruta)
  return {
    val: () => valor,
    exists: () => valor !== null,
    child: (hijo) => foto(arbol, unir(ruta, hijo)),
    parent: () => foto(arbol, partes(ruta).slice(0, -1).join('/')),
    hasChild: (hijo) => tomar(arbol, unir(ruta, hijo)) !== null,
    hasChildren: (hijos) => hijos.every((hijo) => tomar(arbol, unir(ruta, hijo)) !== null),
    isString: () => typeof valor === 'string',
    isNumber: () => typeof valor === 'number',
    isBoolean: () => typeof valor === 'boolean',
  }
}

/** Los nodos de las reglas por los que pasa `ruta`, desde la raíz: [{ regla, ruta, comodines }]. */
function camino(ruta) {
  const nodos = [{ regla: REGLAS, ruta: '', comodines: {} }]
  for (const parte of partes(ruta)) {
    const { regla, ruta: aqui, comodines } = nodos.at(-1)
    const comodin = Object.keys(regla).find((clave) => clave.startsWith('$'))
    const siguiente = Object.hasOwn(regla, parte) ? regla[parte] : regla[comodin]
    if (!siguiente) break
    nodos.push({ regla: siguiente, ruta: unir(aqui, parte), comodines: { ...comodines, ...(!Object.hasOwn(regla, parte) && { [comodin]: parte }) } })
  }
  return nodos
}

function cumple(expresion, { ruta, comodines }, { uid, antes, despues, ahora }) {
  if (typeof expresion !== 'string') return expresion === true
  const codigo = expresion.replace(/\.matches\((\/.*?\/)\)/g, '.match($1) !== null') // el único método con otro nombre
  const nombres = { auth: uid ? { uid } : null, now: ahora, root: foto(antes), data: foto(antes, ruta), newData: foto(despues, ruta), ...comodines }
  return new Function(...Object.keys(nombres), `return ${codigo}`)(...Object.values(nombres)) === true
}

const puedeLeer = (ruta, quien) => camino(ruta).some((nodo) => cumple(nodo.regla['.read'], nodo, quien))

/** Escribir en `ruta`: basta un `.write` por el camino; los `.validate`, todos, del camino y de lo que cuelga. */
function puedeEscribir(ruta, quien) {
  const nodos = camino(ruta)
  if (!nodos.some((nodo) => cumple(nodo.regla['.write'], nodo, quien))) return false
  if (tomar(quien.despues, ruta) === null) return true // los borrados no se validan
  return [...nodos.slice(0, -1), ...ramas(quien.despues, ruta)].every((nodo) => !('.validate' in nodo.regla) || cumple(nodo.regla['.validate'], nodo, quien))
}

function ramas(arbol, ruta) {
  const valor = tomar(arbol, ruta)
  const nodo = camino(ruta).at(-1)
  const deAqui = nodo.ruta === unir(ruta) ? [nodo] : []
  return typeof valor === 'object' ? [...deAqui, ...Object.keys(valor).flatMap((hijo) => ramas(arbol, `${ruta}/${hijo}`))] : deAqui
}

// ── El servidor y el SDK ──

function crearServidor() {
  const escuchas = new Set()
  const servidor = {
    arbol: null,
    ahora: 1_800_000_000_000,
    /** Lo que haya, sin preguntar a las reglas. */
    forzar(cambios) {
      for (const [ruta, valor] of cambios) servidor.arbol = poner(servidor.arbol, ruta, valor)
      for (const avisar of [...escuchas]) avisar()
    },
    escribir(uid, cambios) {
      const despues = cambios.reduce((arbol, [ruta, valor]) => poner(arbol, ruta, valor), servidor.arbol)
      const quien = { uid, antes: servidor.arbol, despues, ahora: servidor.ahora }
      if (!cambios.every(([ruta]) => puedeEscribir(ruta, quien))) throw Object.assign(new Error('PERMISSION_DENIED: Permission denied'), { code: 'PERMISSION_DENIED' })
      servidor.forzar(cambios)
    },
    leer(uid, ruta) {
      if (!puedeLeer(ruta, { uid, antes: servidor.arbol, despues: servidor.arbol, ahora: servidor.ahora })) throw new Error('Permission denied')
      return tomar(servidor.arbol, ruta)
    },
    escuchar(avisar) {
      escuchas.add(avisar)
      avisar()
      return () => escuchas.delete(avisar)
    },
    /** Un móvil. `red.falta` hace que no conteste nadie. */
    movil(uid, { falta = false, errorDeEntrada = null } = {}) {
      const red = { conectado: false, avisos: new Map(), llamadas: [], falta }
      const sdk = crearSDK(servidor, uid, red, errorDeEntrada)
      return {
        uid,
        red,
        transporte: crearTransporteFirebase(CONFIG, { sdk, nuevo: false, espera: 40 }),
        /** Se corta la conexión: el servidor escribe lo que se le había dejado dicho. */
        caer() {
          red.conectado = false
          for (const mirar of red.alCambiarConexion ?? []) mirar(false) // como el SDK: primero se entera de que no hay red
          servidor.forzar([...red.avisos])
          red.avisos.clear()
        },
      }
    },
  }
  return servidor
}

/** Los tres módulos del SDK. Comprueba lo que recibe: un argumento cambiado de sitio falla aquí. */
function crearSDK(servidor, uid, red, errorDeEntrada) {
  const APP = { soy: 'app' }
  const AUTH = { soy: 'auth' }
  const BASE = { soy: 'base' }
  let dentro = null
  let claves = 0

  const ref = (base, ruta) => {
    assert.equal(base, BASE)
    assert.match(ruta, /^[^/#$[\]]+(\/[^/.#$[\]]+)*$/, 'una ruta sin barras de más ni signos prohibidos')
    return { ref: ruta, key: partes(ruta).at(-1) }
  }
  const de = (r) => { assert.equal(typeof r?.ref, 'string', 'el primer argumento es una referencia'); return r.ref }
  const especiales = () => ({ '.info/connected': red.conectado, '.info/serverTimeOffset': red.conectado ? 5000 : null })
  const capturar = async (hacer) => { await null; return hacer() }

  function vigilar(r, alFallar, mirar) {
    const ruta = de(r)
    assert.equal(typeof alFallar, 'function', 'con aviso si se pierde el permiso')
    let baja = () => {}
    let activa = true
    const empezar = () => {
      if (!activa) return
      if (ruta in especiales()) {
        if (especiales()[ruta] !== null) mirar(especiales()[ruta])
        return
      }
      try {
        baja = servidor.escuchar(() => mirar(servidor.leer(dentro, ruta)))
      } catch (error) {
        alFallar(error)
      }
    }
    // Lo de .info llega antes de que onValue vuelva, como en el SDK cuando ya tiene el dato.
    if (ruta === '.info/connected') (red.alCambiarConexion ??= new Set()).add(mirar)
    if (ruta in especiales()) empezar()
    else setImmediate(empezar)
    return () => { activa = false; baja() }
  }
  const instantanea = (key, valor) => ({ key, val: () => valor })

  return {
    app: { initializeApp: (config) => { assert.deepEqual(config, CONFIG); red.llamadas.push('app'); return APP } },
    auth: {
      indexedDBLocalPersistence: 'indexed',
      browserLocalPersistence: 'local',
      browserSessionPersistence: 'sesion',
      initializeAuth: (app, opciones) => { assert.equal(app, APP); red.persistencia = opciones.persistence; return AUTH },
      async signInAnonymously(auth) {
        assert.equal(auth, AUTH)
        if (errorDeEntrada) throw errorDeEntrada
        dentro = uid
        return { user: { uid } }
      },
    },
    database: {
      getDatabase(app) {
        assert.equal(app, APP)
        assert.ok(dentro, 'la base se abre con la sesión ya iniciada')
        red.conectado = !red.falta
        return BASE
      },
      ref,
      get: (r) => (red.falta ? new Promise(() => {}) : capturar(() => instantanea(r.key, servidor.leer(dentro, de(r))))),
      set: (r, valor) => { const ruta = de(r); return capturar(() => servidor.escribir(dentro, [[ruta, valor]])) },
      update(r, cambios) {
        const claves = Object.keys(cambios)
        assert.ok(!claves.some((a) => claves.some((b) => b.startsWith(`${a}/`))), 'ninguna ruta de un update puede contener a otra')
        const lista = claves.map((clave) => [`${de(r)}/${clave}`, cambios[clave]])
        return capturar(() => servidor.escribir(dentro, lista))
      },
      push: (r, ...resto) => { assert.equal(resto.length, 0); return ref(BASE, `${de(r)}/-N${String(claves++).padStart(4, '0')}${uid}`) },
      onValue(r, cb, alFallar) {
        let antes
        return vigilar(r, alFallar, (valor) => {
          const texto = JSON.stringify(valor)
          if (texto === antes) return
          antes = texto
          cb(instantanea(r.key, valor))
        })
      },
      onChildAdded(r, cb, alFallar) {
        let habia = []
        return vigilar(r, alFallar, (valor) => {
          const ahora = Object.keys(valor ?? {}).sort()
          const nuevos = ahora.filter((clave) => !habia.includes(clave))
          habia = ahora
          for (const clave of nuevos) cb(instantanea(clave, valor[clave]), null)
        })
      },
      onDisconnect: (r) => {
        const ruta = de(r)
        return {
          set: (valor) => capturar(() => {
            const quien = { uid: dentro, antes: servidor.arbol, despues: poner(servidor.arbol, ruta, valor), ahora: servidor.ahora }
            if (!puedeEscribir(ruta, quien)) throw Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' })
            red.avisos.set(ruta, valor)
          }),
          cancel: async () => { red.avisos.delete(ruta) },
        }
      },
    },
  }
}

const enMarcha = []
afterEach(() => enMarcha.splice(0).forEach((a) => a.parar()))

const reposo = async () => { for (let i = 0; i < 6; i++) await calma() }
const rechazada = (promesa) => assert.rejects(promesa, /no ha dado permiso/)

/** Móviles conectados. El reloj del servidor va 5 s por delante del de los móviles, que es el de verdad. */
async function conectados(...uids) {
  const servidor = crearServidor()
  servidor.ahora = Date.now() + 5000
  const moviles = uids.map((uid) => servidor.movil(uid))
  for (const m of moviles) await m.transporte.conectar()
  return { servidor, moviles }
}

/** Una sala con la anfitriona dentro, `a`, y los demás. */
async function sala(...uids) {
  const { servidor, moviles } = await conectados(...uids)
  const codigo = await crearSala(moviles[0])
  const base = `salas/${codigo}`
  for (const { uid, transporte } of moviles) await transporte.escribir(`${base}/jugadores/${uid}`, ficha())
  return { servidor, moviles, codigo, base }
}
const ficha = (resto = {}) => ({ nombre: 'Ana', nivel: 4, color: '#F5822F', emoji: '🦊', conectado: true, entro: 1, ...resto })

// ── El transporte ──

test('conectar da el uid y la hora del servidor, y no avisa antes de tiempo', async () => {
  const { moviles: [a] } = await conectados('a')
  assert.deepEqual(a.red.persistencia, ['indexed', 'local'])
  assert.ok(Math.abs(a.transporte.horaServidor() - Date.now() - 5000) < 50)
  const { horaServidor } = a.transporte // sin `this`
  assert.equal(typeof horaServidor(), 'number')

  const visto = []
  const dejar = a.transporte.escucharConexion((si) => visto.push(si))
  assert.deepEqual(visto, [], 'el SDK avisa dentro de onValue; el transporte, después')
  await calma()
  assert.deepEqual(visto, [true])
  dejar()

  a.transporte.escucharConexion((si) => visto.push(si))()
  await calma()
  assert.deepEqual(visto, [true], 'si se deja de escuchar, no llega ni lo que estaba en camino')
})

test('con ?nuevo, cada pestaña es otro jugador', async () => {
  const servidor = crearServidor()
  const red = { avisos: new Map(), llamadas: [] }
  await crearTransporteFirebase(CONFIG, { sdk: crearSDK(servidor, 'a', red, null), nuevo: true }).conectar()
  assert.equal(red.persistencia, 'sesion')
})

test('sin red, conectar y leer se rinden con un mensaje en español', async () => {
  const servidor = crearServidor()
  await assert.rejects(servidor.movil('a', { falta: true }).transporte.conectar(), /Comprueba la conexión a internet/)
  const m = servidor.movil('b')
  await m.transporte.conectar()
  m.red.falta = true
  await assert.rejects(m.transporte.leer('salas/BCDF/meta'), /Comprueba la conexión a internet/)
})

test('los errores de Firebase se dicen en español y conservan el original', async () => {
  const casos = [
    ['auth/network-request-failed', /conexión a internet/],
    ['auth/operation-not-allowed', /acceso anónimo/],
    ['auth/admin-restricted-operation', /acceso anónimo/],
    ['auth/configuration-not-found', /acceso anónimo/],
    ['auth/api-key-not-valid.-please-pass-a-valid-api-key.', /clave/],
    ['auth/requests-from-referer-https://otra.web-are-blocked.', /clave/],
    ['auth/too-many-requests', /demasiada gente/],
    ['auth/internal-error', /Vuelve a intentarlo/],
  ]
  for (const [code, esperado] of casos) {
    const original = Object.assign(new Error(`Firebase: Error (${code}).`), { code })
    await assert.rejects(crearServidor().movil('a', { errorDeEntrada: original }).transporte.conectar(), (error) => {
      assert.match(error.message, esperado)
      assert.equal(error.cause, original)
      return true
    })
  }
})

test('empujar devuelve la clave, y escucharHijos da cada hijo una vez y en orden', async () => {
  const { moviles: [a, b], base, servidor } = await sala('a', 'b')
  const vistos = []
  a.transporte.escucharHijos(`${base}/acciones`, (clave, { a: texto }) => vistos.push([clave, texto]))
  const uno = await b.transporte.empujar(`${base}/acciones`, { de: 'b', a: 'uno', p: 0 })
  const dos = await b.transporte.empujar(`${base}/acciones`, { de: 'b', a: 'dos', p: 0 })
  await reposo()
  assert.deepEqual(vistos, [[uno, 'uno'], [dos, 'dos']])
  // Un borrado que el servidor rechaza hace reaparecer al hijo en el SDK.
  const accion = tomar(servidor.arbol, `${base}/acciones/${uno}`)
  servidor.forzar([[`${base}/acciones/${uno}`, null]])
  servidor.forzar([[`${base}/acciones/${uno}`, accion]])
  await reposo()
  assert.equal(vistos.length, 2)
})

test('alDesconectar lo escribe el servidor al caerse, salvo que se anule', async () => {
  const { moviles: [a, b], base } = await sala('a', 'b')
  const ruta = `${base}/jugadores/b/conectado`
  await b.transporte.alDesconectar(ruta, false)
  b.caer()
  assert.equal(await a.transporte.leer(ruta), false)

  await b.transporte.escribir(ruta, true)
  const anular = await b.transporte.alDesconectar(ruta, false)
  await anular()
  b.caer()
  assert.equal(await a.transporte.leer(ruta), true)
})

// ── Las reglas ──

test('reglas: sin sesión no hay nada, y las salas no se pueden listar', async () => {
  const { servidor, moviles: [a], base } = await sala('a')
  for (const ruta of ['meta', 'jugadores', 'publico', 'vistas/a', 'anfitrion/estado']) assert.throws(() => servidor.leer(null, `${base}/${ruta}`), ruta)
  assert.throws(() => servidor.escribir(null, [['salas/BBBB', { meta: { anfitrion: 'a', creada: servidor.ahora, fase: 'vestibulo' } }]]))
  for (const ruta of ['salas', base, `${base}/vistas`]) await rechazada(a.transporte.leer(ruta))
  assert.equal(await a.transporte.leer('salas/XXXX/meta'), null, 'una sala que no existe da null')
})

test('reglas: una sala se crea si no existe o si caducó, y solo la cierra quien la creó', async () => {
  const { servidor, moviles: [a, b], base } = await sala('a', 'b')
  const nueva = (anfitrion, resto = {}) => ({ meta: { anfitrion, creada: servidor.ahora, fase: 'vestibulo', ...resto } })
  await rechazada(b.transporte.escribir(base, nueva('b')))
  await rechazada(b.transporte.escribir(base, null))
  await rechazada(b.transporte.escribir('salas/BBBB', nueva('a'))) // en nombre de otro
  await rechazada(b.transporte.escribir('salas/ABCD', nueva('b'))) // un código que la aplicación no daría
  await rechazada(b.transporte.escribir('salas/BBBB', nueva('b', { creada: servidor.ahora + 3600_000 }))) // no caducaría nunca
  await rechazada(b.transporte.escribir('salas/BBBB', { ...nueva('b'), basura: 'x' }))
  await rechazada(b.transporte.escribir('basura', 'x'))

  await a.transporte.actualizar(base, { publico: '{}', 'anfitrion/estado': '{}' })
  servidor.ahora += 12 * 3600_000 + 1000
  await rechazada(b.transporte.escribir(`${base}/meta`, nueva('b').meta)) // sin borrar lo que había
  await b.transporte.escribir(base, nueva('b'))
  assert.deepEqual(Object.keys(tomar(servidor.arbol, base)), ['meta'])
  await rechazada(a.transporte.escribir(base, null))
  await b.transporte.escribir(base, null)
  assert.equal(servidor.arbol, null)
})

test('reglas: a las 12 horas, de una sala solo se puede leer cuándo se creó', async () => {
  const { servidor, moviles: [a, b], base } = await sala('a', 'b')
  await a.transporte.actualizar(base, { publico: '{}' })
  const nombres = ['meta', 'jugadores', 'jugadores/a', 'publico']
  servidor.ahora += 11 * 3600_000
  for (const ruta of nombres) assert.ok(await b.transporte.leer(`${base}/${ruta}`), ruta)
  servidor.ahora += 3600_000 + 1000 // con margen: la sala se crea unos milisegundos después de fijar `ahora`
  for (const m of [a, b]) for (const ruta of nombres) await rechazada(m.transporte.leer(`${base}/${ruta}`))
  assert.equal(typeof await b.transporte.leer(`${base}/meta/creada`), 'number')
  assert.throws(() => servidor.leer(null, `${base}/meta/creada`))
})

test('una sala caducada «no existe» para quien llega, y su código se puede volver a usar', async () => {
  const { servidor, moviles: [a, b], codigo, base } = await sala('a', 'b')
  servidor.forzar([[`${base}/meta/creada`, servidor.ahora - 12 * 3600_000 - 1000]]) // el reloj de los móviles es el de verdad
  for (const m of [a, b]) {
    const cliente = crearCliente({ transporte: m.transporte, codigo, uid: m.uid })
    enMarcha.push({ parar: () => cliente.salir() })
    await reposo()
    assert.equal(cliente.foto().situacion, 'no-existe')
  }
  const letras = [...codigo]
  assert.equal(await crearSala({ ...b, azar: { elegir: () => letras.shift() } }), codigo)
  assert.deepEqual(Object.keys(tomar(servidor.arbol, base)), ['meta'])
  assert.equal(tomar(servidor.arbol, `${base}/meta/anfitrion`), 'b')
})

test('reglas: cada uno escribe lo suyo, y lo demás solo el anfitrión', async () => {
  const { moviles: [a, b, c], base } = await sala('a', 'b', 'c')
  const suyo = { publico: '{}', 'meta/fase': 'partida', 'meta/juego': 'impostor', 'vistas/b': { v: '{}', p: 1, n: 1, t: 1 }, 'anfitrion/estado': '{}' }
  for (const [ruta, valor] of Object.entries(suyo)) await rechazada(b.transporte.actualizar(base, { [ruta]: valor }))
  await a.transporte.actualizar(base, { ...suyo, acciones: null })
  await rechazada(a.transporte.actualizar(base, { 'meta/anfitrion': 'b' }))

  await b.transporte.actualizar(`${base}/jugadores/b`, { nombre: 'Berta', nivel: 2 })
  await rechazada(b.transporte.actualizar(`${base}/jugadores/c`, { nombre: 'Tonto' }))
  await a.transporte.actualizar(`${base}/jugadores`, { 'c/nombre': 'Ana 2', 'b/emoji': '🐼' })
  await a.transporte.escribir(`${base}/jugadores/c`, null)
  await rechazada(c.transporte.escribir(`${base}/jugadores/c/conectado`, true)) // lo han quitado: que no queden restos
  await rechazada(c.transporte.alDesconectar(`${base}/jugadores/c/conectado`, false))
  await rechazada(c.transporte.escribir('salas/XXXX/jugadores/c', ficha())) // una sala que no existe
})

test('reglas: la vista de uno no la lee otro, ni el anfitrión', async () => {
  const { moviles: [a, b, c], base } = await sala('a', 'b', 'c')
  await a.transporte.actualizar(base, { 'vistas/b': { v: '"gato"', p: 1, n: 1, t: 1 }, 'anfitrion/estado': '"gato"' })
  assert.equal((await b.transporte.leer(`${base}/vistas/b`)).v, '"gato"')
  for (const m of [a, c]) await rechazada(m.transporte.leer(`${base}/vistas/b`))
  for (const m of [b, c]) await rechazada(m.transporte.leer(`${base}/anfitrion/estado`))
  assert.equal(await a.transporte.leer(`${base}/anfitrion/estado`), '"gato"')
})

test('reglas: las acciones, en nombre propio y desde dentro; las lee y las borra el anfitrión', async () => {
  const { servidor, moviles: [a, b, c], base } = await sala('a', 'b', 'c')
  const ruta = `${base}/acciones`
  const clave = await b.transporte.empujar(ruta, { de: 'b', a: '{}', p: 1 })
  await rechazada(b.transporte.empujar(ruta, { de: 'c', a: '{}', p: 1 }))
  await rechazada(b.transporte.leer(ruta))
  for (const m of [b, c]) await rechazada(m.transporte.escribir(`${ruta}/${clave}`, null))
  await rechazada(b.transporte.escribir(`${ruta}/${clave}`, { de: 'b', a: '{"otra":1}', p: 1 })) // no se cambia
  const intruso = servidor.movil('z')
  await intruso.transporte.conectar()
  await rechazada(intruso.transporte.empujar(ruta, { de: 'z', a: '{}', p: 1 }))
  await a.transporte.actualizar(base, { [`acciones/${clave}`]: null })
  assert.equal(await a.transporte.leer(ruta), null)
})

test('reglas: tamaños y tipos', async () => {
  const { moviles: [a, b], base } = await sala('a', 'b')
  const texto = (n) => 'x'.repeat(n)
  const yo = (resto) => b.transporte.escribir(`${base}/jugadores/b`, ficha(resto))
  await yo({ nombre: texto(20) })
  for (const mal of [{ nombre: texto(21) }, { nombre: 7 }, { nombre: null }, { nivel: 5 }, { nivel: null }, { edad: 40 }, { emoji: texto(17) }, { conectado: 'si' }]) await rechazada(yo(mal))
  await b.transporte.empujar(`${base}/acciones`, { de: 'b', a: texto(20_000), p: 1 })
  await rechazada(b.transporte.empujar(`${base}/acciones`, { de: 'b', a: texto(20_001), p: 1 }))
  const vista = (n) => a.transporte.actualizar(base, { 'vistas/b': { v: texto(n), p: 1, n: 1, t: 1 } })
  await vista(200_000)
  await rechazada(vista(200_001))
})

test('reglas: a cada sitio, solo sus campos', async () => {
  const { moviles: [a, b], base } = await sala('a', 'b')
  const vista = (resto) => ({ 'vistas/b': { v: '{}', p: 1, n: 1, t: 1, ...resto } })
  const malas = [
    { 'meta/fase': 'otra' }, { 'meta/fase': null, 'meta/juego': 'impostor' }, { 'meta/juego': 7 }, { 'meta/juego': 'x'.repeat(41) }, { 'meta/otro': 1 },
    { 'jugadores/b/color': '#F5822F0' }, { 'jugadores/b/entro': 'ayer' },
    { publico: { a: 1 } }, { publico: 'x'.repeat(200_001) }, { otro: 'x' },
    vista({ v: null }), vista({ p: null }), vista({ v: 1 }), vista({ p: 'x' }), vista({ n: 'x' }), vista({ t: 'x' }), vista({ otro: 1 }),
    { 'anfitrion/estado': 1 }, { anfitrion: 'x' }, { 'anfitrion/otro': 'x' },
  ]
  for (const cambios of malas) await assert.rejects(a.transporte.actualizar(base, cambios), /no ha dado permiso/, JSON.stringify(cambios).slice(0, 80))
  for (const accion of [{ de: 'b', a: '{}' }, { de: 'b', a: '{}', p: 'x' }, { de: 'b', a: '{}', p: 1, otro: 1 }, { de: 'b', p: 1 }]) {
    await rechazada(b.transporte.empujar(`${base}/acciones`, accion))
  }
})

// ── Todo junto ──

test('una partida de El Impostor de principio a fin, con las reglas puestas', async (t) => {
  const errores = t.mock.method(console, 'error', () => {})
  const { servidor, moviles } = await conectados('a', 'b', 'c')
  const codigo = await crearSala(moviles[0])
  const clientes = moviles.map((m) => crearCliente({ ...m, codigo }))
  let copia = null
  const poner1 = () => crearAnfitrion({
    ...moviles[0], codigo, cargarMotor: async () => impostor, copia: { leer: () => copia, guardar: (_, e) => { copia = structuredClone(e); return true }, borrar() {} },
  })
  let anfitrion = await poner1()
  enMarcha.push({ parar: () => anfitrion.parar() })
  await reposo()
  assert.equal(clientes[1].foto().situacion, 'fuera')
  for (const c of clientes) c.entrar(ficha()) // los tres se llaman igual: lo arregla el anfitrión
  await reposo()
  assert.deepEqual(clientes[2].foto().jugadores.map((j) => j.nombre).sort(), ['Ana', 'Ana 2', 'Ana 3'])

  await anfitrion.elegirJuego('impostor', { rondas: 1, tandas: 1 })
  anfitrion.empezar()
  await reposo()
  assert.deepEqual(clientes.map((c) => c.foto().situacion), ['partida', 'partida', 'partida'])
  const palabras = clientes.map((c) => c.foto().vista.palabra)
  assert.equal(new Set(palabras).size, 2, 'uno tiene otra palabra')

  for (const c of clientes) c.enviar({ tipo: 'listo' })
  await reposo()

  // La anfitriona recarga en otro móvil, sin copia local: sigue con la de la red.
  anfitrion.parar()
  copia = null
  anfitrion = await poner1()
  await reposo()

  // Uno se cae y vuelve.
  moviles[1].caer()
  await reposo()
  assert.equal(clientes[0].foto().jugadores.find((j) => j.id === 'b').conectado, false)
  await moviles[1].transporte.escribir(`salas/${codigo}/jugadores/b/conectado`, true)

  clientes[0].enviar({ tipo: 'seguir' })
  await reposo()
  assert.equal(clientes[1].foto().vista.fase, 'voto')
  for (const c of clientes) c.enviar({ tipo: 'votar', id: 'a' })
  await reposo()
  clientes[0].enviar({ tipo: 'seguir' })
  await reposo()
  assert.equal(clientes[2].foto().situacion, 'resultado')
  assert.equal(tomar(servidor.arbol, `salas/${codigo}/acciones`), null, 'las acciones atendidas se borran')
  assert.equal(tomar(servidor.arbol, `salas/${codigo}/vistas`), null, 'y las vistas, al acabar')

  clientes[2].salir()
  await reposo()
  assert.equal(clientes[0].foto().jugadores.length, 2)
  anfitrion.echar('b')
  await reposo()
  assert.equal(clientes[1].foto().situacion, 'echado')
  anfitrion.cerrarSala()
  clientes[0].salir() // como hace la pantalla: borra su ficha de una sala que acaba de desaparecer
  await reposo()
  assert.equal(servidor.arbol, null, 'no queda nada')
  assert.deepEqual(errores.mock.calls.map((c) => c.arguments), [], 'ninguna escritura rechazada por el camino')
})
