// Elegir sin repetir: recuerda, por banco, lo último que se ha servido en este móvil, también de una partida a otra.

const PARTE_RECORDADA = 0.7 // de cada lista se evitan los servidos hace poco, hasta el 70 % de ella
const TOPE = 600 // claves guardadas por banco

/** `leer(banco)` → lista de claves (o null) y `guardar(banco, claves)`. Sin argumentos, en memoria. */
export function crearMemoria({ leer, guardar } = enUnMapa()) {
  return {
    /** Un elemento de `lista` (o `n` distintos, si se da `n`) evitando los servidos hace poco. */
    elegir(azar, banco, lista, n) {
      const cuantos = n ?? 1
      const servidas = leer(banco) ?? []
      const porClave = new Map(lista.map((e) => [clave(e), e]))
      const recientes = servidas.filter((c) => porClave.has(c))
      const evitar = new Set(recientes.slice(-Math.floor(porClave.size * PARTE_RECORDADA) || recientes.length))
      let claves = azar.barajar([...porClave.keys()].filter((c) => !evitar.has(c)))
      // Si se piden más de los que quedan frescos, se completa con los servidos hace más tiempo.
      if (claves.length < cuantos) claves = claves.concat(recientes.filter((c) => evitar.has(c)))
      claves = claves.slice(0, cuantos)
      const nuevas = new Set(claves)
      guardar(banco, servidas.filter((c) => !nuevas.has(c)).concat(claves).slice(-TOPE))
      const elegidos = claves.map((c) => porClave.get(c))
      return n === undefined ? elegidos[0] : elegidos
    },
  }
}

function enUnMapa() {
  const mapa = new Map()
  return { leer: (banco) => mapa.get(banco), guardar: (banco, claves) => mapa.set(banco, claves) }
}

// La clave de un elemento es su `id` o su contenido, resumido a unas pocas letras para que ocupe poco.
function clave(elemento) {
  const texto = typeof elemento === 'string' ? elemento : String(elemento?.id ?? JSON.stringify(elemento))
  let h1 = 0x811c9dc5
  let h2 = 5381
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = (Math.imul(h2, 33) + c) | 0
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)
}
