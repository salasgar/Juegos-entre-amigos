// Detectar el gesto de «acierto» (pantalla hacia el suelo) y «paso» (pantalla hacia el techo). Funciones puras.
//
// Se trabaja con la elevación de la normal de la pantalla (0° = vertical, mirando al frente; +90° = al techo;
// -90° = al suelo), que sale de cos(beta)·cos(gamma). Así no importa si el móvil está apaisado hacia un lado o hacia
// el otro, ni el salto de gamma entre +90 y -90, ni si la pantalla ha girado (`giroPantalla`) o está bloqueada.

export const UMBRAL = 38 // grados desde la referencia para disparar
export const REARME = 15 // hay que volver a menos de esto para el siguiente
export const PAUSA = 800 // ms mínimos entre dos disparos
const REFERENCIA_MAXIMA = 35 // una postura de partida muy tumbada no deja sitio para inclinar

const rad = (g) => (g * Math.PI) / 180
const valida = (l) => Number.isFinite(l?.beta) && Number.isFinite(l?.gamma)

export function elevacion({ beta, gamma }) {
  const z = Math.cos(rad(beta)) * Math.cos(rad(gamma))
  return (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI
}

/** Memoria inicial. Sin referencia: la pone la primera lectura, que es la postura al acabar la cuenta atrás. */
export const sinReferencia = () => ({ referencia: null, armado: false, ultimo: -Infinity })

/** → { memoria, gesto: 'acierto' | 'paso' | null }. No cambia la memoria recibida. */
export function detectar(memoria, lectura, ahora) {
  if (!valida(lectura)) return { memoria, gesto: null }
  const actual = elevacion(lectura)
  const referencia = memoria.referencia ?? Math.max(-REFERENCIA_MAXIMA, Math.min(REFERENCIA_MAXIMA, actual))
  const diferencia = actual - referencia
  let { armado, ultimo } = memoria
  let gesto = null
  if (Math.abs(diferencia) < REARME) armado = true
  else if (armado && Math.abs(diferencia) >= UMBRAL && ahora - ultimo >= PAUSA) {
    gesto = diferencia < 0 ? 'acierto' : 'paso'
    armado = false
    ultimo = ahora
  }
  return { memoria: { referencia, armado, ultimo }, gesto }
}

/**
 * Con la pantalla en vertical (giro bloqueado) y el móvil tumbado, cuántos grados hay que girar el contenido para que
 * se lea derecho: 90 o -90. `null` si la postura no lo dice claro.
 */
export function giroParaLeer(lectura) {
  if (!valida(lectura)) return null
  const x = -Math.cos(rad(lectura.beta)) * Math.sin(rad(lectura.gamma)) // hacia dónde apunta «arriba», en el eje corto
  if (Math.abs(x) < 0.5) return null
  return x < 0 ? -90 : 90
}
