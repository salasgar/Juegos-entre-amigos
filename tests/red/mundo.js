// Varias «pestañas» sin navegador: el transporte local de verdad sobre un almacén y un canal en memoria.
import { crearTransporteLocal } from '../../js/red/transporte-local.js'

export function crearMundo() {
  const datos = new Map()
  const almacen = {
    get length() { return datos.size },
    key: (i) => [...datos.keys()][i] ?? null,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => { datos.set(k, String(v)) },
    removeItem: (k) => { datos.delete(k) },
  }
  const canales = new Set()
  let ahora = 1_800_000_000_000

  return {
    datos,
    get ahora() { return ahora },
    pasar(ms) { ahora += ms },
    /** Una pestaña nueva, ya conectada. `suceso('offline' | 'online' | 'pagehide')` la hace caer o volver. */
    async pestana(uid) {
      const canal = {
        onmessage: null,
        postMessage(m) {
          const copia = JSON.stringify(m)
          for (const otro of canales) if (otro !== canal) queueMicrotask(() => otro.onmessage?.({ data: JSON.parse(copia) }))
        },
      }
      canales.add(canal)
      const oyentes = {}
      const pagina = { addEventListener: (tipo, cb) => { oyentes[tipo] = cb } }
      const transporte = crearTransporteLocal({ almacen, canal, pagina, uid, hora: () => ahora })
      await transporte.conectar()
      return {
        uid,
        transporte,
        suceso: (tipo) => oyentes[tipo]({}),
        /** Se cierra la página: se cae y deja de oír. */
        cerrar() {
          oyentes.pagehide({})
          canales.delete(canal)
        },
      }
    },
  }
}

/** Deja que acaben los avisos en camino. */
export const calma = () => new Promise((r) => setTimeout(r, 5))
