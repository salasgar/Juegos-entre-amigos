import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Entre vosotros hay lobos disfrazados (1, 2 o 3, según cuántos seáis). Solo los lobos se conocen entre sí.',
  'De noche, todos usan el móvil a la vez o por turnos, para que no se note quién es quién. Los lobos eligen a quién asustar.',
  'También hay una persona vidente, que cada noche descubre si alguien es lobo, y otra de guardia, que protege a quien quiera (no a la misma dos noches seguidas).',
  'Al amanecer se sabe quién se ha ido del pueblo del susto. La primera noche los lobos todavía no salen.',
  'De día se habla: acusad, defendeos y mentid si hace falta. Luego se vota a quién echar del pueblo. Si hay empate, no se va nadie.',
  'Quien sale ya no habla ni vota, pero puede mirar.',
  'Gana el pueblo si echa a todos los lobos. Ganan los lobos si llegan a ser tantos como los demás.',
  'Es desde 7 años: hay que guardar un secreto. Los más pequeños pueden formar equipo con alguien.',
]

export { motor, Opciones, reglas, Vista }
