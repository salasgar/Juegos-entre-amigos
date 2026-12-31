import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'La app os pide palabras sin decir para qué: un animal, un sitio, un grito…',
  'No enseñéis lo que escribís: la gracia es la sorpresa.',
  'Con todas las palabras, aparece un cuento que nadie había visto y se lee en voz alta.',
  'Durante el voto se puede volver a oír el cuento.',
  'Después se vota la mejor palabra: en un móvil la elegís entre todos (2 puntos); en sala cada uno vota una que no sea suya (1 punto por voto).',
  'Los peques que no leen oyen lo que se les pide, lo dicen y lo escribe alguien que no esté jugando.',
  'Gana quien más puntos tenga después del último cuento.',
]

export { motor, Opciones, reglas, Vista }
