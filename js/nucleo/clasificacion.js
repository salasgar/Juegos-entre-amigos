// Puestos, empates y las copas de la velada.
import { borrar, guardar, leer } from './almacen.js'

/** De más a menos puntos: [{ jugador, puntos, puesto }]. Los empatados comparten puesto (1, 1, 3…). */
export function clasificar(jugadores, puntuaciones) {
  const filas = jugadores
    .map((jugador, i) => ({ jugador, puntos: puntuaciones[jugador.id] ?? 0, i }))
    .sort((a, b) => b.puntos - a.puntos || a.i - b.i)
  return filas.map(({ jugador, puntos }) => ({
    jugador,
    puntos,
    puesto: 1 + filas.filter((f) => f.puntos > puntos).length,
  }))
}

/** Los que se llevan copa: los primeros, si hay al menos dos jugadores y alguien ha puntuado. */
export function ganadores(jugadores, puntuaciones) {
  if (jugadores.length < 2) return []
  return clasificar(jugadores, puntuaciones).filter((f) => f.puesto === 1 && f.puntos > 0).map((f) => f.jugador)
}

/** La velada: { partidas, copas: { [id]: { jugador, copas } } }, en el almacén de este móvil. */
export const leerVelada = () => leer('velada', { partidas: 0, copas: {} })
export const borrarVelada = () => borrar('velada')

export function sumarALaVelada(velada, jugadores, puntuaciones) {
  const conCopa = ganadores(jugadores, puntuaciones).map((j) => j.id)
  const copas = { ...velada.copas }
  for (const jugador of jugadores) {
    copas[jugador.id] = { jugador, copas: (copas[jugador.id]?.copas ?? 0) + (conCopa.includes(jugador.id) ? 1 : 0) }
  }
  return { partidas: velada.partidas + 1, copas }
}

export const anotarEnLaVelada = (jugadores, puntuaciones) =>
  guardar('velada', sumarALaVelada(leerVelada(), jugadores, puntuaciones))
