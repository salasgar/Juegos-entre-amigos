import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Todos reciben la misma palabra secreta menos uno, el impostor, que recibe otra muy parecida. Nadie sabe si es el impostor: ¡puedes ser tú!',
  'Por turnos, cada uno dice en voz alta una palabra o expresión relacionada con la suya. Luego, otra tanda.',
  'Fíjate en lo que dicen los demás. Si tu palabra no encaja con las otras, quizá el impostor seas tú: disimula.',
  'Después, cada uno vota en secreto quién cree que es el impostor. También te puedes votar a ti.',
  'Quien acierta gana un punto. El impostor también, si se vota a sí mismo.',
  'En cada ronda se sortea otra vez el impostor, y puede repetir. Gana quien más puntos tenga al final.',
  'Es para jugar desde los 7 años: quien tenga menos, que forme equipo con otro jugador. El equipo cuenta como uno solo.',
]

export { motor, Opciones, reglas, Vista }
