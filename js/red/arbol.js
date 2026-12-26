// Un árbol de datos como el de Firebase, sin red: funciones puras que usa el transporte local.

const partes = (ruta) => ruta.split('/').filter(Boolean)
const esObjeto = (x) => x !== null && typeof x === 'object'

/** Lo que hay en `ruta`, o `null`. */
export function tomar(arbol, ruta) {
  let nodo = arbol
  for (const p of partes(ruta)) {
    if (!esObjeto(nodo) || !Object.hasOwn(nodo, p)) return null
    nodo = nodo[p]
  }
  return nodo ?? null
}

/** Un árbol nuevo con `valor` en `ruta` (`null` lo quita). Las ramas que se quedan vacías desaparecen. */
export function poner(arbol, ruta, valor) {
  return ponerEn(arbol, partes(ruta), limpiar(valor, ruta))
}

function ponerEn(nodo, [p, ...resto], valor) {
  if (p === undefined) return valor
  const { [p]: hijo, ...otros } = esObjeto(nodo) ? nodo : {}
  const nuevo = ponerEn(hijo ?? null, resto, valor)
  if (nuevo !== null) otros[p] = nuevo
  return Object.keys(otros).length ? otros : null
}

/** Una copia sin nulos ni objetos vacíos. Falla con lo que Firebase no guardaría tal cual, para enterarse al probar. */
function limpiar(valor, ruta) {
  if (valor === null) return null
  if (['string', 'boolean'].includes(typeof valor) || Number.isFinite(valor)) return valor
  if (!esObjeto(valor) || Array.isArray(valor)) throw new Error(`En «${ruta}» no se puede guardar ${JSON.stringify(valor)}`)
  const copia = {}
  for (const [clave, v] of Object.entries(valor)) {
    if (!clave || /[.#$[\]/]/.test(clave)) throw new Error(`«${clave}» no vale como clave (en «${ruta}»)`)
    const limpio = limpiar(v, `${ruta}/${clave}`)
    if (limpio !== null) copia[clave] = limpio
  }
  return Object.keys(copia).length ? copia : null
}

/** Las hojas que cuelgan de `valor`: [[ruta, texto | número | booleano], …]. */
export function hojas(valor, ruta) {
  if (valor === null) return []
  if (!esObjeto(valor)) return [[ruta, valor]]
  return Object.entries(valor).flatMap(([clave, v]) => hojas(v, `${ruta}/${clave}`))
}
