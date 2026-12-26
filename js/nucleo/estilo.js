// Cargar el `estilo.css` de un juego.
const puestos = new Set()

/** En `index.js` del juego: `usarEstilo(import.meta.url)` carga el `estilo.css` que está a su lado, una sola vez. */
export function usarEstilo(urlDelModulo, fichero = 'estilo.css') {
  const href = new URL(fichero, urlDelModulo).href
  if (puestos.has(href)) return
  puestos.add(href)
  const enlace = document.createElement('link')
  enlace.rel = 'stylesheet'
  enlace.href = href
  document.head.append(enlace)
}
