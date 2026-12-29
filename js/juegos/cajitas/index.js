import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'El móvil, en el centro de la mesa. En tu turno, pon una raya entre dos puntos.',
  'Si con tu raya se cierra un cuadro, es tuyo: se pinta de tu color y pones otra raya.',
  'Si no cierras ninguno, le toca al siguiente.',
  '¡Cuidado! Si dejas un cuadro con tres rayas, el siguiente lo puede cerrar.',
  'Cuando ya no quedan rayas por poner, gana quien tenga más cajitas.',
  'Los peques juegan igual que los demás: no hay que leer nada.',
]

export { motor, Opciones, reglas, Vista }
