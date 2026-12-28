// Transporte para probar: comunica pestañas del mismo navegador, cada una un jugador. La interfaz está en transporte.js.
//
// Cada pestaña tiene el árbol entero en memoria. Los cambios se mandan a las demás por un BroadcastChannel y se guardan
// en localStorage, una clave por hoja (así dos pestañas que escriben a la vez no se pisan), para la pestaña que llegue
// después o que se recargue. Imita a Firebase también cuando se cae la conexión.
import { hojas, poner, tomar } from './arbol.js'

const PREFIJO = 'ja.red/'
const DOCE_HORAS = 12 * 3600_000

/** Los argumentos son para las pruebas en Node; en el navegador, sin ninguno. */
export function crearTransporteLocal({
  almacen = window.localStorage, canal = new BroadcastChannel('ja.red'), pagina = globalThis.window, uid = uidDeLaPestana(), hora = Date.now,
} = {}) {
  let arbol = null
  let conectado = true
  let comprobacion = false // ¿hay ya una revisión de las escuchas en camino?
  const escuchas = new Set()
  const pendientes = [] // sin conexión: lo que hay que mandar al volver, [cambios, alHecho]
  const recibidos = [] // sin conexión: lo que ha llegado y aún no se debería saber
  const alCaer = new Map() // ruta → valor

  // Un «cambio» es [ruta, valor]. Los de una misma escritura van juntos.
  function aplicar(cambios) {
    for (const [ruta, valor] of cambios) arbol = poner(arbol, ruta, valor)
    revisarEscuchas()
  }

  function mandar(cambios) {
    for (const [ruta, valor] of cambios) guardar(ruta, valor)
    canal.postMessage(cambios)
  }

  function guardar(ruta, valor) {
    try {
      for (const clave of clavesBajo(ruta)) almacen.removeItem(clave)
      for (const [hoja, v] of hojas(tomar(poner(null, ruta, valor), ruta), ruta)) almacen.setItem(PREFIJO + hoja, JSON.stringify(v))
    } catch { /* lleno o prohibido: siguen los avisos entre pestañas */ }
  }

  function clavesBajo(ruta) {
    const claves = []
    for (let i = 0; i < almacen.length; i++) {
      const clave = almacen.key(i)
      if (clave === PREFIJO + ruta || clave.startsWith(`${PREFIJO}${ruta}/`)) claves.push(clave)
    }
    return claves
  }

  function hacer(cambios) {
    aplicar(cambios)
    if (!conectado) return new Promise((hecho) => { pendientes.push([cambios, hecho]) })
    mandar(cambios)
    return Promise.resolve()
  }

  function revisarEscuchas() {
    if (comprobacion) return
    comprobacion = true
    queueMicrotask(() => {
      comprobacion = false
      for (const escucha of [...escuchas]) if (escuchas.has(escucha)) escucha()
    })
  }

  function escuchando(escucha) {
    escuchas.add(escucha)
    revisarEscuchas()
    return () => escuchas.delete(escucha)
  }

  function caerse() {
    if (!conectado) return
    conectado = false
    mandar([...alCaer]) // lo haría el servidor; esta pestaña no se entera hasta volver
    recibidos.push([...alCaer])
    alCaer.clear()
    revisarEscuchas()
  }

  function volver() {
    if (conectado) return
    conectado = true
    recibidos.splice(0).forEach(aplicar)
    for (const [cambios, hecho] of pendientes.splice(0)) {
      aplicar(cambios)
      mandar(cambios)
      hecho()
    }
    revisarEscuchas()
  }

  return {
    async conectar() {
      canal.onmessage = ({ data }) => (conectado ? aplicar(data) : recibidos.push(data))
      const leer = (clave) => { try { return JSON.parse(almacen.getItem(clave)) } catch { return null } } // uno roto no impide conectar
      const guardado = clavesBajo('salas').map((clave) => [clave.slice(PREFIJO.length), leer(clave)])
      for (const [ruta, valor] of guardado) arbol = poner(arbol, ruta, valor)
      for (const [codigo, sala] of Object.entries(tomar(arbol, 'salas') ?? {})) {
        if (!(hora() - sala.meta?.creada < DOCE_HORAS)) hacer([[`salas/${codigo}`, null]])
      }
      pagina?.addEventListener('offline', caerse)
      pagina?.addEventListener('online', volver)
      pagina?.addEventListener('pagehide', caerse)
      pagina?.addEventListener('pageshow', (e) => { if (e.persisted) volver() })
      return { uid }
    },
    leer: async (ruta) => tomar(arbol, ruta),
    escribir: async (ruta, valor) => hacer([[ruta, valor]]),
    actualizar: async (ruta, parcial) => hacer(Object.entries(parcial).map(([clave, valor]) => [`${ruta}/${clave}`, valor])),
    async empujar(ruta, valor) {
      const clave = claveNueva(hora())
      await hacer([[`${ruta}/${clave}`, valor]])
      return clave
    },
    escuchar(ruta, cb) {
      let antes // el primer valor siempre es distinto de undefined
      return escuchando(() => {
        const valor = tomar(arbol, ruta)
        const texto = JSON.stringify(valor)
        if (texto === antes) return
        antes = texto
        cb(valor)
      })
    },
    escucharHijos(ruta, cb) {
      const vistos = new Set()
      return escuchando(() => {
        for (const [clave, valor] of Object.entries(tomar(arbol, ruta) ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
          if (vistos.has(clave)) continue
          vistos.add(clave)
          cb(clave, valor)
        }
      })
    },
    async alDesconectar(ruta, valor) {
      alCaer.set(ruta, valor)
      return async () => { alCaer.delete(ruta) }
    },
    escucharConexion(cb) {
      let antes
      return escuchando(() => {
        if (conectado === antes) return
        antes = conectado
        cb(conectado)
      })
    },
    horaServidor: () => hora(),
  }
}

let ultimas = 0

/** Clave que ordena por tiempo y, en el mismo milisegundo, por orden de llegada en esta pestaña. */
function claveNueva(ahora) {
  ultimas = (ultimas + 1) % 46656
  const texto = (n, largo) => n.toString(36).padStart(largo, '0')
  return `-${texto(ahora, 9)}${texto(ultimas, 3)}${texto(Math.floor(Math.random() * 46656), 3)}`
}

/** Cada pestaña es un jugador, y recargarla no lo cambia. */
function uidDeLaPestana() {
  let uid = sessionStorage.getItem('ja.uid')
  if (!uid) {
    uid = `u${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`
    sessionStorage.setItem('ja.uid', uid)
  }
  return uid
}
