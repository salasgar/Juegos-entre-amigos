import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Todo empieza con una frase que hay que dibujar. Con un solo móvil hay una frase por ronda; en sala, una por persona y se juega a la vez.',
  'El dibujo pasa a otra persona, que escribe qué cree que es. La siguiente dibuja eso que ha escrito… ¡y así! Hay un tiempo para cada paso.',
  'Solo ves el paso anterior: ni quién lo ha hecho ni cómo empezó todo.',
  'Al final se enseña la cadena entera, paso a paso. ¡A reírse!',
  'Se da un ❤️ al mejor paso: quien lo ha hecho gana un punto.',
  'Si el último texto dice lo mismo que la frase del principio, ha llegado intacta: un punto para todos los de la cadena.',
  'Es para jugar desde los 7 años: quien tenga menos, que forme equipo con otro jugador. El equipo cuenta como uno solo.',
]

export { motor, Opciones, reglas, Vista }
