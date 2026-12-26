import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'La ruleta saca un tema, y a cada uno le toca una pregunta de ese tema y de su nivel.',
  'Acertar vale 100 puntos, y hasta 50 más cuanto antes respondas.',
  'Si encadenas aciertos, ganas 10 puntos más por cada uno seguido (hasta 50).',
  '«Me la juego», dos veces por partida: se decide viendo solo el tema. Si aciertas, cobras el doble; si fallas, pierdes 50.',
  'La última ronda es la gran final: todo vale doble para todos, y no hay «Me la juego».',
  'A los peques el móvil les lee la pregunta con dibujos, y su tiempo empieza al acabar de leer.',
  'Con un solo móvil se juega por turnos: cada uno gira la ruleta, contesta y lo pasa.',
]

export { motor, Opciones, reglas, Vista }
