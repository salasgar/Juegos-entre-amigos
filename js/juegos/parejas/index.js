import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'El móvil, en el centro de la mesa. Todas las cartas están boca abajo y cada dibujo está dos veces.',
  'En tu turno, levanta dos cartas. Todos las ven: ¡fijaos bien en dónde estaban!',
  'Si son iguales, te las llevas y juegas otra vez.',
  'Si son distintas, se vuelven a tapar y le toca al siguiente.',
  'Gana quien se lleve más parejas. En solitario, intenta acabar en menos intentos.',
  'Los peques juegan igual que los demás: no hay que leer nada.',
]

export { motor, Opciones, reglas, Vista }
