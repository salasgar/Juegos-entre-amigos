import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Sentaos en corro, en el orden de la lista. El móvil es una bomba con la mecha escondida.',
  'Quien la tiene dice en voz alta algo que cumpla su reto, pulsa «¡Hecho, paso!» y se la da a quien toque.',
  'No vale repetir lo que ya se ha dicho en esa ronda. Si el grupo no da la respuesta por buena, hay que decir otra.',
  'Cada persona tiene un reto de su nivel. A los peques el móvil se lo lee, y mientras tanto la mecha no corre.',
  'Cuando suene el tic-tac rápido, queda muy poco. A quien le explote, pierde la ronda.',
  'Cada ronda, un punto para todos menos para quien ha explotado. Gana quien más tenga.',
  'Con «Eliminación», cada explosión quita una de tus vidas (3, o 2 si jugáis 7 o más; se puede cambiar) y gana quien aguante hasta el final.',
]

export { motor, Opciones, reglas, Vista }
