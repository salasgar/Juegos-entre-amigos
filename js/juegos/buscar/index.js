import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'El móvil se queda en la mesa: es la meta. Al pulsar «¡Ya!», dice qué hay que traer.',
  'Todos lo buscan a la vez y vuelven a la meta con ello. Dos personas no pueden traer el mismo objeto.',
  'Cuando llegues, enséñalo y toca tu dibujo. Entre todos decidís si vale; si no vale, toca otra vez y sigue buscando.',
  'La primera persona en llegar gana 3 puntos; la segunda, 2; las demás, 1 si llegan a tiempo.',
  'Deprisa, pero andando: nada de correr por las escaleras, coger cosas que se rompan ni rebuscar en lo ajeno.',
  'Los peques pueden buscar de la mano de alguien mayor, y el móvil lo lee en voz alta.',
  'Al acabar, cada cosa vuelve a su sitio.',
]

export { motor, Opciones, reglas, Vista }
