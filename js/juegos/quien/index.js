import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Sale una pregunta que empieza por «¿Quién de nosotros…?» y todos eligen a alguien de la mesa. Vale elegirse a uno mismo.',
  '«A la de tres»: contad hasta tres y señalad todos a la vez con el dedo. Tocad en la pantalla a quien se lleve más dedos.',
  'Con voto secreto (cada uno en su móvil, o pasando uno), cada uno vota sin que los demás lo vean.',
  'Quien más votos tenga se lleva el título de la pregunta. Si hay empate, lo comparten.',
  'Con voto secreto, gana un punto quien haya votado a alguien que se lleva el título: ¡hay que conocer bien al grupo!',
  'Si una pregunta no os encaja, pedid otra. Al final cada uno recoge sus diplomas.',
  'Los peques pueden jugar: la pregunta se lee en voz alta y se elige tocando su dibujo.',
]

export { motor, Opciones, reglas, Vista }
