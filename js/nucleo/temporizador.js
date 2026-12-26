// Un despertador que mira la hora del reloj, no cuánto lleva esperando: si el móvil se bloquea o la pestaña se duerme,
// al volver suena enseguida en vez de con retraso.

/** `poner(fin, cb)` llama a `cb` cuando `hora()` llegue a `fin` (nunca antes). Volver a poner cancela lo anterior. */
export function crearTemporizador(hora = Date.now) {
  let espera = null
  let pendiente = null

  function revisar() {
    clearTimeout(espera)
    if (!pendiente) return
    const falta = pendiente.fin - hora()
    if (falta <= 0) {
      const { cb } = pendiente
      quitar()
      cb()
    } else {
      espera = setTimeout(revisar, Math.min(Math.ceil(falta), 60_000))
    }
  }

  const alVolver = () => { if (document.visibilityState === 'visible') revisar() }
  const hayPagina = typeof document !== 'undefined'

  function quitar() {
    clearTimeout(espera)
    if (pendiente && hayPagina) document.removeEventListener('visibilitychange', alVolver)
    pendiente = null
  }

  return {
    poner(fin, cb) {
      quitar()
      pendiente = { fin, cb }
      if (hayPagina) document.addEventListener('visibilitychange', alVolver)
      espera = setTimeout(revisar, Math.max(0, Math.min(Math.ceil(fin - hora()), 60_000)))
    },
    quitar,
  }
}

/** Segundos que se enseñan en una cuenta atrás: 5, 4, 3, 2, 1 y 0 justo al acabar. */
export const segundosRestantes = (fin, ahora) => Math.max(0, Math.ceil((fin - ahora) / 1000))
