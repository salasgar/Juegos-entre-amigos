// El service worker: registrarlo y avisar cuando hay una versión nueva esperando.
import { Aviso, Boton, html, useEffect, useReducer } from '../ui/componentes.js'

let nueva = null // el service worker descargado que espera su turno
let pedida = false
const oyentes = new Set()

/** En el ordenador de desarrollo no se registra (estorbaría), salvo con `?sw` en la dirección. */
export function registrarServiceWorker() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  if (!navigator.serviceWorker || (local && !new URLSearchParams(location.search).has('sw'))) return

  const avisar = (sw) => {
    nueva = sw
    oyentes.forEach((repintar) => repintar())
  }
  // Cuando otra pestaña (o la aplicación instalada) pulsa «Actualizar», la versión nueva se queda también con esta: se
  // recarga, o mezclaría su núcleo viejo con los juegos nuevos que cargue después. La partida está guardada y sigue.
  const habia = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (pedida || habia) location.reload() })
  navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url)).then((registro) => {
    // La primera instalación no es «una versión nueva»: solo si ya había otra sirviendo la página.
    const mirar = (sw) => {
      const comprobar = () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) avisar(sw) }
      comprobar()
      sw.addEventListener('statechange', comprobar)
    }
    if (registro.waiting) mirar(registro.waiting)
    if (registro.installing) mirar(registro.installing)
    registro.addEventListener('updatefound', () => mirar(registro.installing))
    // Una aplicación instalada puede pasar días abierta: se mira al volver a ella.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registro.update().catch(() => {})
    })
  }).catch((error) => console.warn('No se puede guardar para jugar sin conexión:', error))
}

/** «Hay una versión nueva», con su botón. Solo se pone en el inicio: nunca a mitad de una partida. */
export function VersionNueva() {
  const [, repintar] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    oyentes.add(repintar)
    repintar()
    return () => oyentes.delete(repintar)
  }, [])
  if (!nueva) return null
  const actualizar = () => {
    pedida = true
    nueva.postMessage('actualizar')
  }
  return html`
    <div class="version-nueva" data-prueba="version-nueva">
      <${Aviso} icono="✨">Hay una versión nueva.<//>
      <${Boton} tipo="secundario" alTocar=${actualizar} prueba="actualizar">Actualizar<//>
    </div>`
}
