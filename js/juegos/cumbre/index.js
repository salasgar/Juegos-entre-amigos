import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Cada uno sube su montaña: por turnos, responde una pregunta de su edad con cuatro respuestas.',
  'Si aciertas, subes una altura. Las preguntas se ponen más difíciles cuanto más arriba estás.',
  'Si fallas o se acaba el tiempo, pierdes una cuerda y caes al último campamento. Sin cuerdas, ya no subes más.',
  'Tienes tres comodines: Mitad quita dos respuestas falsas, El grupo te da su opinión y Cambio trae otra pregunta.',
  'La partida acaba cuando todos han llegado arriba o se han quedado sin cuerdas, o tras 10 vueltas (14 si sois 5 o menos; se puede cambiar).',
  'Cada altura vale 10 puntos, cada cuerda que te sobre 3 y cada comodín sin usar 1.',
  'A los peques se les lee la pregunta en voz alta y eligen mirando los dibujos.',
]

export { motor, Opciones, reglas, Vista }
