// Los juegos de la aplicación. Un juego cuyo módulo aún no existe sale en el catálogo como «Próximamente».
//
// `desde`: la edad mínima recomendada. Sin él, 4 años (vale para peques). Un número vale para todos los modos;
// { sala: 7 } solo para ese modo (en los demás, 4).
import { enumerar } from '../nucleo/texto.js'

export const EDAD_PEQUES = 4

export const JUEGOS = [
  {
    id: 'cinco-segundos', nombre: 'Cinco Segundos', icono: '⏱️', color: '#FF5A5F',
    lema: 'Tres respuestas antes de que se acabe el tiempo',
    modos: ['mesa'], min: 2, max: 12, minutos: 10,
    cargar: () => import('./cinco-segundos/index.js'),
  },
  {
    id: 'impostor', nombre: 'El Impostor', icono: '🕵️', color: '#9B7BFF',
    lema: 'Todos tienen la misma palabra… menos uno',
    modos: ['mesa', 'sala'], min: 3, max: 12, desde: 7, minutos: 20,
    cargar: () => import('./impostor/index.js'),
  },
  {
    id: 'patata', nombre: 'Patata caliente', icono: '💣', color: '#FF8A3D',
    lema: 'Di algo y pásala antes de que explote',
    modos: ['mesa'], min: 3, max: 12, minutos: 10,
    cargar: () => import('./patata/index.js'),
  },
  {
    id: 'frente', nombre: 'En la frente', icono: '🙃', color: '#36C5F0',
    lema: 'Adivina la palabra que llevas en la frente',
    modos: ['mesa'], min: 2, max: 12, minutos: 15,
    cargar: () => import('./frente/index.js'),
  },
  {
    id: 'dedos', nombre: 'Dedos rápidos', icono: '👆', color: '#FFCB2E',
    lema: 'Reflejos: el móvil en la mesa y todos a la vez',
    modos: ['mesa'], min: 2, max: 6, minutos: 5,
    cargar: () => import('./dedos/index.js'),
  },
  {
    id: 'cumbre', nombre: 'La Cumbre', icono: '🏔️', color: '#5AA9FF',
    lema: 'Sube la montaña pregunta a pregunta',
    modos: ['mesa', 'sala'], min: 1, max: 8, minutos: 30,
    cargar: () => import('./cumbre/index.js'),
  },
  {
    id: 'sabelotodo', nombre: 'Sabelotodo', icono: '🧠', color: '#FF7AB6',
    lema: 'Preguntas a la vez: cada uno, las de su nivel',
    modos: ['mesa', 'sala'], min: 2, max: 12, minutos: 15,
    cargar: () => import('./sabelotodo/index.js'),
  },
  {
    id: 'basta', nombre: '¡Basta!', icono: '✋', color: '#4CCB7A',
    lema: 'Una letra, varias categorías y a correr',
    modos: ['sala', 'mesa'], min: 2, max: 12, desde: { sala: 7 }, minutos: 15,
    cargar: () => import('./basta/index.js'),
  },
  {
    id: 'telefono', nombre: 'Teléfono loco', icono: '🎨', color: '#2CC9B5',
    lema: 'Dibuja, describe, dibuja… y a ver qué llega',
    modos: ['mesa', 'sala'], min: 3, max: 10, desde: 7, minutos: 15,
    cargar: () => import('./telefono/index.js'),
  },
  {
    id: 'cuento', nombre: 'Cuento disparatado', icono: '📖', color: '#F5B041',
    lema: 'Poned palabras a ciegas y escuchad el cuento',
    modos: ['mesa', 'sala'], min: 2, max: 12, minutos: 10,
    cargar: () => import('./cuento/index.js'),
  },
  {
    id: 'quien', nombre: '¿Quién de nosotros…?', icono: '👉', color: '#FF8FA3',
    lema: 'Votad quién es más probable que…',
    modos: ['mesa', 'sala'], min: 3, max: 12, minutos: 10,
    cargar: () => import('./quien/index.js'),
  },
  {
    id: 'farol', nombre: 'El Farol', icono: '🎭', color: '#C98BFF',
    lema: 'Invéntate la respuesta y engaña a los demás',
    modos: ['sala', 'mesa'], min: 3, max: 10, desde: 7, minutos: 20,
    cargar: () => import('./farol/index.js'),
  },
  {
    id: 'cifra', nombre: 'La Cifra', icono: '🔢', color: '#A5D63F',
    lema: 'Llega al número con las fichas que te tocan',
    modos: ['mesa', 'sala'], min: 1, max: 10, minutos: 20,
    cargar: () => import('./cifra/index.js'),
  },
  {
    id: 'onda', nombre: 'En la misma onda', icono: '📡', color: '#8C9BFF',
    lema: 'Una pista, una escala y a acertar el punto exacto',
    modos: ['mesa', 'sala'], min: 2, max: 12, minutos: 15,
    cargar: () => import('./onda/index.js'),
  },
  {
    id: 'pista', nombre: 'Pista única', icono: '🔎', color: '#4FC3F7',
    lema: 'Escribe una pista que no se le ocurra a nadie más',
    modos: ['sala', 'mesa'], min: 3, max: 10, desde: 7, minutos: 20,
    cargar: () => import('./pista/index.js'),
  },
  {
    id: 'verdades', nombre: 'Dos verdades y una trola', icono: '🤥', color: '#FFA07A',
    lema: 'Cuenta tres cosas de ti: una es mentira',
    modos: ['sala', 'mesa'], min: 3, max: 10, desde: 7, minutos: 15,
    cargar: () => import('./verdades/index.js'),
  },
  {
    id: 'lobos', nombre: 'Noche de lobos', icono: '🐺', color: '#93A8C9',
    lema: 'Hay lobos disfrazados en el pueblo: descubridlos',
    modos: ['sala', 'mesa'], min: 5, max: 12, desde: 7, minutos: 20,
    cargar: () => import('./lobos/index.js'),
  },
  {
    id: 'ojo', nombre: 'A ojo', icono: '👁️', color: '#F2C14E',
    lema: '¿Cuántos hay? Gana quien más se acerque',
    modos: ['mesa', 'sala'], min: 2, max: 12, minutos: 15,
    cargar: () => import('./ojo/index.js'),
  },
  {
    id: 'prefieres', nombre: '¿Qué prefieres?', icono: '🤔', color: '#E67FDB',
    lema: 'Adivina qué va a elegir cada uno',
    modos: ['mesa', 'sala'], min: 2, max: 12, minutos: 10,
    cargar: () => import('./prefieres/index.js'),
  },
  {
    id: 'emojis', nombre: 'Dilo con emojis', icono: '😜', color: '#FFD84D',
    lema: 'Cuenta un título sin escribir ni una letra',
    modos: ['sala', 'mesa'], min: 3, max: 10, desde: 7, minutos: 15,
    cargar: () => import('./emojis/index.js'),
  },
  {
    id: 'parejas', nombre: 'Parejas', icono: '🃏', color: '#5FD3A3',
    lema: 'Levanta dos cartas iguales: a ver esa memoria',
    modos: ['mesa'], min: 1, max: 6, minutos: 10,
    cargar: () => import('./parejas/index.js'),
  },
  {
    id: 'buscar', nombre: '¡A buscar!', icono: '🏃', color: '#FF9F43',
    lema: 'La aplicación pide algo y todos a buscarlo',
    modos: ['mesa'], min: 2, max: 12, minutos: 10,
    cargar: () => import('./buscar/index.js'),
  },
  {
    id: 'cajitas', nombre: 'Cajitas', icono: '🟩', color: '#7ACB4A',
    lema: 'Pon rayas, cierra cuadros y no los regales',
    modos: ['mesa'], min: 2, max: 6, minutos: 10,
    cargar: () => import('./cajitas/index.js'),
  },
]

export const buscarJuego = (id) => JUEGOS.find((j) => j.id === id)

const cargas = new Map()

/** El módulo de un juego ({ motor, Vista, Opciones?, reglas }) o `null` si aún no existe o no se ha podido cargar. */
export function cargarJuego(id) {
  if (!cargas.has(id)) {
    const juego = buscarJuego(id)
    const carga = !juego ? Promise.resolve(null) : juego.cargar().catch((error) => {
      cargas.delete(id)
      // Que falte la carpeta es normal; un error de programación dentro del juego, no: que se vea en la consola.
      if (!/import|fetch/i.test(error?.message)) console.error(`El juego «${id}» no carga:`, error)
      return null
    })
    cargas.set(id, carga)
  }
  return cargas.get(id)
}

/** La edad mínima recomendada para `juego` en ese modo ('mesa' o 'sala'). */
export function edadMinima(juego, modo) {
  const desde = typeof juego.desde === 'object' ? juego.desde[modo] : juego.desde
  return desde ?? EDAD_PEQUES
}

/**
 * El aviso que se enseña antes de empezar si hay peques (nivel 1) y el juego, en ese modo, no es para ellos; '' si no
 * hace falta. Solo avisa: no impide jugar ni quita a nadie.
 */
export function avisoDeEdad(juego, modo, jugadores) {
  const edad = edadMinima(juego, modo)
  const nombres = jugadores.filter((j) => j.nivel === 1).map((j) => j.nombre)
  if (edad <= EDAD_PEQUES || !nombres.length) return ''
  const uno = nombres.length === 1
  const quitar = uno ? 'su ficha' : 'sus fichas'
  const como = modo === 'sala'
    ? `en los dos casos, quien ha creado la sala puede quitar ${quitar} tocando ${uno ? 'su nombre' : 'sus nombres'}`
    : `en los dos casos, quitad ${quitar} del grupo`
  const equipo = uno
    ? 'puede formar equipo con otro jugador (contáis como uno solo)'
    : 'pueden formar equipo con otros jugadores (cada equipo cuenta como uno solo)'
  return `Este juego es desde ${edad} años. ${enumerar(nombres)} ${equipo} o descansar esta partida: ${como}.`
}

/** Por qué no se puede jugar a `juego` con `n` jugadores en ese modo, o '' si se puede. */
export function motivoNo(juego, { n, modo }) {
  if (!juego.modos.includes(modo)) return modo === 'mesa' ? 'Solo con varios móviles' : 'Solo con un móvil'
  if (n < juego.min) return n === juego.min - 1 ? 'Falta 1 jugador' : `Faltan ${juego.min - n} jugadores`
  if (n > juego.max) return `Máximo ${juego.max} jugadores`
  return ''
}
