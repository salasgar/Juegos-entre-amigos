import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Cada uno escribe en secreto tres cosas de sí mismo: dos verdades y una trola.',
  'Después salen las tres revueltas, y los demás buscan la trola. Se puede preguntar por los detalles… y quien las ha escrito, disimular.',
  'Con un solo móvil: a la de tres, enseñad todos a la vez uno, dos o tres dedos. En una sala, cada uno vota en el suyo.',
  'Quien la pilla gana 1 punto. Quien la ha escrito gana 1 punto por cada persona a la que engaña.',
  'Las mejores trolas son pequeñas y creíbles; las mejores verdades, las que parecen mentira.',
  'Es desde 7 años. Los más pequeños pueden formar equipo con alguien y contar las suyas al oído.',
]

export { motor, Opciones, reglas, Vista }
