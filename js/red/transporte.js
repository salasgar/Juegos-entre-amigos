// Por dónde viajan los mensajes de una sala. Hay dos implementaciones con la misma interfaz: `transporte-local.js`
// (pestañas del mismo navegador, para probar) y `transporte-firebase.js` (móviles de verdad).
//
// Es una base de datos en forma de árbol. Una `ruta` es un texto: 'salas/BCDF/jugadores/u1'.
//
//   async conectar()             → { uid }, la identidad de este cliente: la misma al recargar. Al volver, `horaServidor`
//                                  ya da la hora buena
//   leer(ruta)                   → Promise<valor | null>
//   escribir(ruta, valor)        → Promise. Sustituye lo que hubiera; `null` borra
//   actualizar(ruta, parcial)    → Promise. Escribe varias cosas de una vez (todas o ninguna) y deja lo demás como
//                                  está. Las claves de `parcial` pueden ser rutas: { 'meta/fase': 'partida', acciones: null }
//   empujar(ruta, valor)         → Promise<clave>. Hijo nuevo, con una clave que ordena por tiempo
//   escuchar(ruta, cb)           → función para dejarlo. cb(valor | null) al principio y en cada cambio
//   escucharHijos(ruta, cb)      → función para dejarlo. cb(clave, valor) una vez por cada hijo que haya o que llegue, en orden
//   alDesconectar(ruta, valor)   → Promise<función para anularlo>. Lo escribe el servidor si este cliente se cae. Vale
//                                  para una caída: después de volver hay que pedirlo otra vez
//   escucharConexion(cb)         → función para dejarlo. cb(true | false) al principio y en cada cambio
//   horaServidor()               → ms. La misma en todos los móviles: con ella van los plazos y las cuentas atrás
//
// Lo que cumplen las dos:
//   - Las funciones no usan `this`: se pueden pasar sueltas (`hora: transporte.horaServidor`).
//   - Ninguna `cb` se llama antes de que `escuchar…` haya devuelto.
//   - Lo que uno escribe le llega también a sus propias escuchas, aunque en ese momento no tenga conexión.
//   - Sin conexión, las escrituras esperan y salen al volver: su promesa no se resuelve hasta entonces. No uses `await`
//     con ellas si la pantalla depende de que siga.
//   - Como en Firebase, un `null` o un objeto vacío no se guardan: desaparecen. No se admiten listas ni `undefined`, y
//     las claves no llevan . # $ [ ] /. Por eso lo que tiene forma libre (el estado, las vistas, las acciones) viaja
//     como texto JSON.
import configuracion from './firebase-config.js'

const enLocal = () => ['localhost', '127.0.0.1'].includes(location.hostname)
const pideLocal = () => new URLSearchParams(location.search).has('local')

/** Qué transporte toca: 'local', 'firebase' o null (no hay salas). `?local` en la dirección manda siempre. */
export function tipoTransporte() {
  if (pideLocal()) return 'local'
  if (configuracion) return 'firebase'
  return enLocal() ? 'local' : null
}

let conexion = null

/** El transporte de esta página, ya conectado: { transporte, uid }. Si falla, la próxima llamada vuelve a intentarlo. */
export function conectarTransporte() {
  conexion ??= elegirTransporte().then(async (transporte) => ({ transporte, ...(await transporte.conectar()) }))
  conexion.catch(() => { conexion = null })
  return conexion
}

async function elegirTransporte() {
  const tipo = tipoTransporte()
  if (tipo === 'local') return (await import('./transporte-local.js')).crearTransporteLocal()
  if (tipo === 'firebase') return (await import('./transporte-firebase.js')).crearTransporteFirebase(configuracion)
  throw new Error('Las salas todavía no están disponibles.')
}

/** La dirección para entrar en una sala, para el QR y para compartirla. */
export function enlaceDeSala(codigo) {
  return `${location.origin}${location.pathname}${pideLocal() ? '?local' : ''}#/sala/${codigo}`
}
