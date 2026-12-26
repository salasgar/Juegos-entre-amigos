// Ajustes de este móvil: sonido, voz, vibración y tema.
import { guardar, leer } from './almacen.js'

export const AJUSTES_POR_DEFECTO = { sonido: true, voz: true, vibracion: true, tema: 'auto' }

export const ajustes = () => ({ ...AJUSTES_POR_DEFECTO, ...leer('ajustes', {}) })

export function cambiarAjustes(parcial) {
  guardar('ajustes', { ...ajustes(), ...parcial })
}
