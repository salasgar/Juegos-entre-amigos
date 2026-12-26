// Vibración. En iPhone no existe: por eso nunca puede ser la única señal de nada.
import { ajustes } from './ajustes.js'

/** vibrar(200) o vibrar([100, 50, 100]) */
export function vibrar(patron = 60) {
  try {
    if (ajustes().vibracion) navigator.vibrate?.(patron)
  } catch { /* sin vibración */ }
}
