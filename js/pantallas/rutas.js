// Navegación por `#`: la dirección dice en qué pantalla se está, así que «atrás» y recargar funcionan.
import { useEffect, useState } from '../ui/componentes.js'

export function rutaActual() {
  try {
    return decodeURIComponent(location.hash.replace(/^#\/?/, '/')) || '/'
  } catch {
    return '/' // un enlace con un «%» suelto
  }
}

/** ir('/catalogo'). Con `reemplazar`, «atrás» no vuelve a la pantalla que se deja. */
export function ir(ruta, { reemplazar = false } = {}) {
  const url = `#${ruta}`
  if (reemplazar) {
    history.replaceState(null, '', url)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    location.hash = url
  }
}

export function useRuta() {
  const [ruta, cambiar] = useState(rutaActual)
  useEffect(() => {
    const alCambiar = () => cambiar(rutaActual())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  return ruta
}

/** casa('/juego/:id', '/juego/patata') → { id: 'patata' }; si no casa, null. */
export function casa(patron, ruta) {
  const a = patron.split('/').filter(Boolean)
  const b = ruta.split('/').filter(Boolean)
  if (a.length !== b.length) return null
  const datos = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) datos[a[i].slice(1)] = b[i]
    else if (a[i] !== b[i]) return null
  }
  return datos
}
