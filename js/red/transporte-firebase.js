// El transporte de verdad: Firebase Realtime Database con acceso anónimo. La interfaz está en transporte.js; cómo se
// monta el proyecto y qué protege cada regla, en FIREBASE.md.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1'

const SIN_RED = 'No se ha podido llegar al servidor de las salas. Comprueba la conexión a internet y vuelve a intentarlo.'
const SIN_PERMISO = 'La sala no ha dado permiso. Puede que se haya cerrado o que sea de otra partida: vuelve a entrar con el código.'
const MAL_CONFIGURADO = 'Las salas no están bien configuradas en Firebase.'

/** Lo que dice Firebase (error.code, o un trozo del mensaje) → lo que se enseña. El original va en `cause`. */
const MENSAJES = [
  [/permission.?denied/i, SIN_PERMISO],
  [/network-request-failed|auth\/timeout/, SIN_RED],
  [/operation-not-allowed|admin-restricted-operation|configuration-not-found/, `${MAL_CONFIGURADO} Falta activar el acceso anónimo.`],
  [/api-key|requests-from-referer|app-not-authorized|unauthorized-domain/, `${MAL_CONFIGURADO} La clave no vale para esta página.`],
  [/too-many-requests|quota-exceeded/, 'Hay demasiada gente entrando a la vez. Espera un par de minutos y vuelve a intentarlo.'],
]

function traducir(error) {
  if (error?.traducido) return error
  const pista = `${error?.code ?? ''} ${error?.message ?? error}`
  const mensaje = MENSAJES.find(([patron]) => patron.test(pista))?.[1] ?? 'Ha fallado la conexión con la sala. Vuelve a intentarlo.'
  return nuevoError(mensaje, error)
}

const nuevoError = (mensaje, cause) => Object.assign(new Error(mensaje, { cause }), { traducido: true })

/** Lo mismo que `promesa`, con los errores en español. */
const enEspanol = (promesa) => promesa.catch((error) => { throw traducir(error) })

/** `promesa`, o un error si tarda demasiado: sin conexión, Firebase espera para siempre. */
function conLimite(promesa, ms, mensaje = SIN_RED) {
  let reloj
  const limite = new Promise((_, fallar) => { reloj = setTimeout(() => fallar(nuevoError(mensaje)), ms) })
  return Promise.race([promesa, limite]).finally(() => clearTimeout(reloj))
}

async function cargarSDK() {
  try {
    const [app, auth, database] = await Promise.all(['app', 'auth', 'database'].map((m) => import(`${SDK}/firebase-${m}.js`)))
    return { app, auth, database }
  } catch (error) {
    // Algunos navegadores recuerdan que un módulo falló y no lo vuelven a pedir hasta recargar.
    throw nuevoError('No se ha podido cargar lo que hace falta para las salas. Comprueba la conexión a internet y recarga la página.', error)
  }
}

/**
 * @param configuracion { apiKey, authDomain, databaseURL, projectId, appId }
 * @param sdk para las pruebas: { app, auth, database }, los tres módulos del SDK o unos dobles
 * @param nuevo otro jugador en cada pestaña (`?nuevo` en la dirección), para probar varios en un navegador
 * @param espera ms que se espera al servidor antes de decir que no hay conexión
 */
export function crearTransporteFirebase(configuracion, {
  sdk = null, nuevo = new URLSearchParams(globalThis.location?.search).has('nuevo'), espera = 12_000,
} = {}) {
  let db // el módulo de la base de datos
  let base // la base de datos
  let desfase = 0 // hora del servidor menos la de este móvil

  const en = (ruta) => db.ref(base, ruta)

  async function conectar() {
    const { app: moduloApp, auth: moduloAuth, database } = sdk ?? await conLimite(cargarSDK(), espera * 2)
    db = database
    // Si `conectar` ya falló antes en esta página, las tres llamadas devuelven lo que ya había.
    const app = moduloApp.initializeApp(configuracion)
    // initializeAuth, y no getAuth + setPersistence: con `nuevo`, getAuth recuperaría antes al jugador de las otras pestañas.
    // Tampoco carga lo de entrar con ventanas emergentes, que aquí no se usa.
    const auth = moduloAuth.initializeAuth(app, {
      persistence: nuevo ? moduloAuth.browserSessionPersistence : [moduloAuth.indexedDBLocalPersistence, moduloAuth.browserLocalPersistence],
    })
    const { user } = await conLimite(moduloAuth.signInAnonymously(auth), espera) // el de siempre, si ya lo había
    base = db.getDatabase(app)
    await conLimite(ponerEnHora(), espera)
    return { uid: user.uid }
  }

  /** Se resuelve cuando el servidor contesta por primera vez (antes no hay desfase); luego lo mantiene al día. */
  function ponerEnHora() {
    return new Promise((hecho, fallar) => {
      db.onValue(en('.info/serverTimeOffset'), (foto) => {
        if (typeof foto.val() !== 'number') return
        desfase = foto.val()
        hecho()
      }, fallar)
    })
  }

  /**
   * `apuntarse(avisar, alFallar)` pone la escucha y devuelve cómo quitarla. Firebase puede llamar antes de devolver, si ya
   * tiene el dato: `avisar` lo deja para después.
   */
  function escuchando(ruta, apuntarse) {
    let activa = true
    const baja = apuntarse(
      (aviso) => queueMicrotask(() => { if (activa) aviso() }),
      (error) => console.error(`Se ha dejado de escuchar «${ruta}»:`, error),
    )
    return () => {
      activa = false
      baja()
    }
  }

  return {
    conectar: () => enEspanol(conectar()),
    leer: async (ruta) => (await enEspanol(conLimite(db.get(en(ruta)), espera))).val(),
    escribir: async (ruta, valor) => { await enEspanol(db.set(en(ruta), valor)) },
    actualizar: async (ruta, parcial) => { await enEspanol(db.update(en(ruta), parcial)) },
    async empujar(ruta, valor) {
      const hijo = db.push(en(ruta)) // solo la clave, que lleva dentro la hora del servidor
      await enEspanol(db.set(hijo, valor))
      return hijo.key
    },
    escuchar: (ruta, cb) => escuchando(ruta, (avisar, alFallar) => db.onValue(en(ruta), (foto) => avisar(() => cb(foto.val())), alFallar)),
    escucharHijos(ruta, cb) {
      const vistos = new Set() // si el servidor rechaza un borrado, Firebase vuelve a dar el hijo
      return escuchando(ruta, (avisar, alFallar) => db.onChildAdded(en(ruta), (foto) => {
        if (vistos.has(foto.key)) return
        vistos.add(foto.key)
        avisar(() => cb(foto.key, foto.val()))
      }, alFallar))
    },
    async alDesconectar(ruta, valor) {
      const aviso = db.onDisconnect(en(ruta))
      await enEspanol(aviso.set(valor))
      return () => aviso.cancel().catch((error) => console.error(`No se ha podido anular el aviso de «${ruta}»:`, error))
    },
    escucharConexion: (cb) => escuchando('.info/connected', (avisar, alFallar) => db.onValue(en('.info/connected'), (foto) => avisar(() => cb(foto.val() === true)), alFallar)),
    horaServidor: () => Date.now() + desfase,
  }
}
