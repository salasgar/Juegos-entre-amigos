// Guardado en este móvil (localStorage), con prefijo propio y sin fallar nunca: si el almacén está lleno o prohibido
// (modo privado, cookies bloqueadas), los datos viven en memoria hasta que se cierre la página.

const PREFIJO = 'ja.'
const enMemoria = new Map()
const oyentes = new Map()

let almacen = null
try {
  if (typeof window !== 'undefined') almacen = window.localStorage
} catch { /* prohibido: solo memoria */ }

/** Cambia el almacén de debajo (solo para las pruebas). `null` = solo memoria. */
export function usarAlmacenamiento(otro) {
  almacen = otro
  enMemoria.clear()
}

export function leer(clave, porDefecto = null) {
  if (enMemoria.has(clave)) return JSON.parse(enMemoria.get(clave))
  try {
    const texto = almacen?.getItem(PREFIJO + clave)
    return texto == null ? porDefecto : JSON.parse(texto)
  } catch {
    return porDefecto
  }
}

/** Guarda un valor que se pueda pasar a JSON. Devuelve `true` si ha quedado guardado de verdad. */
export function guardar(clave, valor) {
  const texto = JSON.stringify(valor)
  let duradero = false
  try {
    if (almacen) {
      almacen.setItem(PREFIJO + clave, texto)
      duradero = true
    }
  } catch { /* lleno o prohibido */ }
  if (duradero) enMemoria.delete(clave)
  else enMemoria.set(clave, texto)
  avisar(clave)
  return duradero
}

export function borrar(clave) {
  enMemoria.delete(clave)
  try { almacen?.removeItem(PREFIJO + clave) } catch { /* nada que borrar */ }
  avisar(clave)
}

/** Borra todo lo que esta aplicación ha guardado en el móvil (y nada más). */
export function borrarTodo() {
  const claves = new Set(enMemoria.keys())
  try {
    for (let i = 0; i < (almacen?.length ?? 0); i++) {
      const clave = almacen.key(i)
      if (clave?.startsWith(PREFIJO)) claves.add(clave.slice(PREFIJO.length))
    }
  } catch { /* nada */ }
  claves.forEach(borrar)
}

/** Llama a `cb` cada vez que cambie `clave` en esta pestaña. Devuelve la función para dejar de escuchar. */
export function suscribir(clave, cb) {
  if (!oyentes.has(clave)) oyentes.set(clave, new Set())
  oyentes.get(clave).add(cb)
  return () => oyentes.get(clave)?.delete(cb)
}

function avisar(clave) {
  oyentes.get(clave)?.forEach((cb) => cb())
}
