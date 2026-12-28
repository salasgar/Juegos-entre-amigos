import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Sale una letra. Con cada uno en su móvil, escribid una palabra por categoría que empiece por esa letra.',
  'Quien tenga rellenas las suyas puede tocar «¡Basta!»: los demás tienen 10 segundos. Si nadie lo toca, la ronda dura 90 segundos.',
  'Las primeras categorías son obligatorias: tres para peques y niños, cinco para jóvenes y las seis para adultos.',
  'Al revisar, una respuesta que nadie más tiene vale 10 puntos, y una repetida, 5. Quien dijo «¡Basta!» gana 5 más si sus obligatorias valen.',
  'Si una respuesta no os vale, tocadla para protestar: con más de la mitad de los demás en contra, vale 0.',
  'Si la letra o las categorías no os gustan, quien dirige puede pedir otras en los primeros segundos, antes de que nadie conteste.',
  'Los peques juegan en pareja con un mayor que les escribe.',
  'Con un solo móvil se juega en voz alta: por turnos, decid una palabra antes de que acabe el tiempo. Los peques pueden usar cualquier letra.',
]

export { motor, Opciones, reglas, Vista }
