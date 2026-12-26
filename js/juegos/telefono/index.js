import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'A cada uno le toca una frase y tiene que dibujarla.',
  'El dibujo pasa a otra persona, que escribe qué cree que es. La siguiente dibuja eso que ha escrito… ¡y así!',
  'Solo ves el paso anterior: ni quién lo ha hecho ni cómo empezó todo.',
  'Al final se enseña la cadena entera, paso a paso. ¡A reírse!',
  'Se da un ❤️ al mejor paso: quien lo ha hecho gana un punto.',
  'Si el último texto dice lo mismo que la frase del principio, ha llegado intacta: un punto para todos los de la cadena.',
  'Los peques dibujan. Si les toca escribir, un mayor escribe lo que ellos digan.',
]

export { motor, Opciones, reglas, Vista }
