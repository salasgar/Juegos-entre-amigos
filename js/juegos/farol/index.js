import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Sale una pregunta muy rara: un dato curioso al que le falta un trozo, o una palabra que casi nadie conoce.',
  'Cada uno se inventa en secreto una respuesta que parezca verdad: ese es su farol.',
  'Luego se mezclan los faroles con la respuesta verdadera y cada uno vota la que se cree. El suyo no le sale.',
  'Si votas la verdad, ganas 2 puntos. Por cada persona que se crea tu farol, ganas 1.',
  'Si al inventar escribes la verdad sin querer, ganas 1 punto y tienes que inventarte otra cosa.',
  'Si dos escriben lo mismo, su farol sale una sola vez y los dos ganan sus votos.',
  'Los peques de 4 a 6 años juegan en pareja con un mayor. Gana quien más puntos tenga al final.',
]

export { motor, Opciones, reglas, Vista }
