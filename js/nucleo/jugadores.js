// Los jugadores de este móvil: se guardan en el orden en que están sentados y se recuerdan de una reunión a otra.
import { guardar, leer } from './almacen.js'
import { nivelDeEdad } from './niveles.js'

export const EMOJIS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐢', '🐧', '🦉', '🐝', '🐳', '🐨']

export const COLORES = [
  '#F5822F', '#5B8BF7', '#3DBB5C', '#FFD23F', '#F25C74', '#B377E8',
  '#19B5A5', '#5CC8F5', '#C68A4E', '#F9A8C5', '#F45BD0', '#A9B0BD',
]

export const MAX_NOMBRE = 14

/** Un perfil: { id, nombre, edad (número o null), nivel, color, emoji }. */
export function crearPerfil({ nombre, edad = null, nivel, color, emoji }, otros = []) {
  const e = edad === '' || edad == null ? null : Number(edad)
  return {
    id: 'j' + globalThis.crypto.getRandomValues(new Uint32Array(1))[0].toString(36),
    nombre: limpiarNombre(nombre),
    edad: e,
    nivel: nivel ?? nivelDeEdad(e),
    color: color ?? primeroLibre(COLORES, otros.map((j) => j.color)),
    emoji: emoji ?? primeroLibre(EMOJIS, otros.map((j) => j.emoji)),
  }
}

export const limpiarNombre = (nombre) => String(nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOMBRE)

function primeroLibre(lista, usados) {
  return lista.find((x) => !usados.includes(x)) ?? lista[usados.length % lista.length]
}

/** Lo que reciben los motores y las vistas: sin la edad, que no sale de este móvil. */
export const paraMotor = ({ id, nombre, nivel, color, emoji }) => ({ id, nombre, nivel, color, emoji })

export const leerJugadores = () => leer('jugadores', [])
export const guardarJugadores = (lista) => guardar('jugadores', lista)

/** Negro o blanco, lo que mejor se lea encima de `color` (#RRGGBB). */
export function colorTexto(color) {
  const canal = (i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luz = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5)
  return 1.05 / (luz + 0.05) > (luz + 0.05) / 0.0624 ? '#FFFFFF' : '#1D1A33'
}
