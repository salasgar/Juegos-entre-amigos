// Azar sembrable (mulberry32). Los motores no usan Math.random: reciben uno de estos en `ctx.azar`.

export function crearAzar(semilla = semillaNueva()) {
  let s = semilla >>> 0
  const uno = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Entero de 0 a n-1. */
  const entero = (n) => Math.floor(uno() * n)
  return {
    entero,
    /** Un elemento de la lista (`undefined` si está vacía). */
    elegir: (lista) => lista[entero(lista.length)],
    /** Una copia barajada; no toca la original. */
    barajar(lista) {
      const copia = [...lista]
      for (let i = copia.length - 1; i > 0; i--) {
        const j = entero(i + 1)
        ;[copia[i], copia[j]] = [copia[j], copia[i]]
      }
      return copia
    },
  }
}

export function semillaNueva() {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]
}
