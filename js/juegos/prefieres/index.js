import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'En cada ronda hay un protagonista. Salen dos cosas y elige en secreto la que prefiere.',
  'Los demás adivinan qué ha elegido.',
  'Con un solo móvil: a la de tres, señalad todos a la vez con el dedo hacia arriba (la primera) o hacia abajo (la segunda).',
  'En una sala, cada uno contesta en su móvil.',
  'Quien acierta gana 1 punto. El protagonista no puntúa, pero todos lo son las mismas veces.',
  'No hay respuestas malas: cada uno prefiere lo que prefiere.',
  'Los peques eligen tocando el dibujo.',
]

export { motor, Opciones, reglas, Vista }
