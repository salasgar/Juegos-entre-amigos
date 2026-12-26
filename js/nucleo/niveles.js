// Los cuatro niveles por edad.

export const NIVELES = [
  { n: 1, nombre: 'Peques', edades: 'De 4 a 6 años', icono: '🐣' },
  { n: 2, nombre: 'Niños', edades: 'De 7 a 11 años', icono: '🛴' },
  { n: 3, nombre: 'Jóvenes', edades: 'De 12 a 17 años', icono: '🎧' },
  { n: 4, nombre: 'Adultos', edades: 'De 18 años en adelante', icono: '☕' },
]

export const infoNivel = (n) => NIVELES[n - 1] ?? NIVELES[3]
export const nombreNivel = (n) => infoNivel(n).nombre

/** Sin edad (vacía o rara) se entiende que es adulto. */
export function nivelDeEdad(edad) {
  if (edad === '' || edad == null || !Number.isFinite(Number(edad))) return 4
  const e = Number(edad)
  return e <= 6 ? 1 : e <= 11 ? 2 : e <= 17 ? 3 : 4
}

/**
 * El nivel del grupo es el menor. Con `{ desde: 2 }` no cuentan los de nivel 1 (los juegos en que el peque juega con
 * ayuda de un mayor); si no queda nadie, el menor de todos.
 */
export function nivelDelGrupo(jugadores, { desde = 1 } = {}) {
  const todos = jugadores.map((j) => j.nivel)
  const cuentan = todos.filter((n) => n >= desde)
  return Math.min(...(cuentan.length ? cuentan : todos), 4)
}
