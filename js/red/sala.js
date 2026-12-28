// Lo que comparten el anfitrión y los demás: los datos de una sala, su código y cómo se crea.
//
// salas/<CODIGO>/
//   meta             { anfitrion: uid, creada: ms, fase: 'vestibulo' | 'partida' | 'resultado', juego: id | nada }
//   jugadores/<uid>  { nombre, nivel, color, emoji, conectado, entro: ms }     lo escribe cada uno (y el anfitrión)
//   publico          texto JSON: lo que puede saber todo el mundo (ver `publico` en anfitrion.js)
//   vistas/<uid>     { v: texto JSON con lo que ve ese jugador, p: nº de partida, n: nº de secuencia, t: ms }
//   acciones/<clave> { de: uid, a: texto JSON con la acción, p: nº de partida } las lee y las borra el anfitrión
//   anfitrion/estado texto JSON: todo lo que necesita el anfitrión para seguir si recarga
import { crearAzar } from '../nucleo/azar.js'
import { COLORES, EMOJIS, limpiarNombre, MAX_NOMBRE } from '../nucleo/jugadores.js'

export const MAX_EN_SALA = 12
export const CADUCA = 12 * 3600_000 // una sala más vieja está abandonada: nadie la puede leer y su código se puede volver a usar

const LETRAS = 'BCDFGHJKLMNPRSTVWXZ' // sin vocales: ni palabras ni confusiones
const LARGO = 4

/** Lo que haya escrito alguien, convertido en un código: mayúsculas, solo letras que valen y cuatro como mucho. */
export const limpiarCodigo = (texto) =>
  [...String(texto ?? '').toUpperCase()].filter((c) => LETRAS.includes(c)).slice(0, LARGO).join('')

export const esCodigo = (codigo) => codigo.length === LARGO && limpiarCodigo(codigo) === codigo

export const rutaDeSala = (codigo) => `salas/${codigo}`

/** Crea una sala vacía y devuelve su código. Escribe la sala entera de una vez: si había una caducada, desaparece. */
export async function crearSala({ transporte, uid, azar = crearAzar() }) {
  for (let intento = 0; intento < 20; intento++) {
    const codigo = Array.from({ length: LARGO }, () => azar.elegir([...LETRAS])).join('')
    const creada = await transporte.leer(`${rutaDeSala(codigo)}/meta/creada`) // lo único que se puede leer de una caducada
    if (creada && transporte.horaServidor() - creada < CADUCA) continue
    await transporte.escribir(rutaDeSala(codigo), { meta: { anfitrion: uid, creada: transporte.horaServidor(), fase: 'vestibulo' } })
    return codigo
  }
  throw new Error('No se ha podido crear la sala. Prueba otra vez.')
}

/** Los de la sala, por orden de llegada: [{ id, nombre, nivel, color, emoji, conectado, entro }]. */
export function listaDeJugadores(jugadores) {
  return Object.entries(jugadores ?? {})
    .filter(([, j]) => typeof j?.nombre === 'string' && [1, 2, 3, 4].includes(j.nivel)) // sin restos de quien ya se ha ido
    .map(([id, { nombre, nivel, color, emoji, conectado, entro }]) => ({
      id,
      nombre: limpiarNombre(nombre) || '?',
      nivel,
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : COLORES[0],
      emoji: typeof emoji === 'string' ? emoji.slice(0, 8) : EMOJIS[0],
      conectado: conectado === true,
      entro: Number(entro) || 0,
    }))
    .sort((a, b) => a.entro - b.entro || (a.id < b.id ? -1 : 1))
}

/**
 * Dos con el mismo nombre, animal o color no se distinguen: cambia el que ha llegado después. Devuelve solo los cambios,
 * { 'uid/nombre': 'Ana 2', 'uid/emoji': '🐼' }.
 */
export function arreglarRepetidos(lista) {
  const cambios = {}
  const usados = { nombre: [], emoji: [], color: [] }
  // Primero se apuntan los que se quedan con lo suyo, para no darle a nadie lo que ya tiene otro.
  const pendientes = lista.flatMap((j) => ['nombre', 'emoji', 'color'].filter((campo) => {
    const valor = campo === 'nombre' ? j.nombre.toLowerCase() : j[campo]
    if (usados[campo].includes(valor)) return true
    usados[campo].push(valor)
    return false
  }).map((campo) => ({ j, campo })))
  for (const { j, campo } of pendientes) {
    const nuevo = campo === 'nombre' ? nombreLibre(j.nombre, usados.nombre) : (campo === 'emoji' ? EMOJIS : COLORES).find((x) => !usados[campo].includes(x))
    if (!nuevo) continue
    usados[campo].push(campo === 'nombre' ? nuevo.toLowerCase() : nuevo)
    cambios[`${j.id}/${campo}`] = nuevo
  }
  return cambios
}

function nombreLibre(nombre, usados) {
  for (let n = 2; ; n++) {
    const nuevo = `${nombre.slice(0, MAX_NOMBRE - 1 - String(n).length).trim()} ${n}`
    if (!usados.includes(nuevo.toLowerCase())) return nuevo
  }
}

export function leerJSON(texto) {
  try {
    return typeof texto === 'string' ? JSON.parse(texto) : null
  } catch {
    return null
  }
}
