// Que la pantalla no se apague a mitad de partida (Wake Lock). Donde no existe, no pasa nada.

/** Mantiene la pantalla encendida hasta que se llame a la función que devuelve. */
export function mantenerEncendida() {
  let cerrojo = null
  let activo = true

  async function pedir() {
    if (!activo || document.visibilityState !== 'visible') return
    try {
      const nuevo = await navigator.wakeLock?.request('screen')
      if (activo) cerrojo = nuevo
      else nuevo?.release()
    } catch { /* batería baja o no permitido */ }
  }

  document.addEventListener('visibilitychange', pedir)
  pedir()
  return () => {
    activo = false
    document.removeEventListener('visibilitychange', pedir)
    cerrojo?.release().catch(() => {})
  }
}
