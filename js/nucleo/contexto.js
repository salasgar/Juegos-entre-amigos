// El `ctx` que recibe cada llamada a un motor: { azar, ahora, elegir }.
import * as almacen from './almacen.js'
import { crearAzar } from './azar.js'
import { crearMemoria } from './memoria.js'

/** Devuelve una función que fabrica el `ctx` de cada acción, con la hora de ese momento. */
export function crearContexto({ azar = crearAzar(), memoria = memoriaDelMovil(), hora = Date.now } = {}) {
  const elegir = (banco, lista, n) => memoria.elegir(azar, banco, lista, n)
  return (ahora = hora()) => ({ azar, ahora, elegir })
}

export function memoriaDelMovil() {
  return crearMemoria({
    leer: (banco) => almacen.leer(`memoria.${banco}`, []),
    guardar: (banco, claves) => almacen.guardar(`memoria.${banco}`, claves),
  })
}
