import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'En sala, cada uno en su móvil: sale una letra y hay que escribir, en cada categoría, una palabra que empiece por ella.',
  'Quien tenga rellenas las obligatorias puede tocar «¡Basta!»: los demás tienen 10 segundos. Si nadie lo toca, la ronda dura 90. Son obligatorias las tres primeras para niños, cinco para jóvenes y las seis para adultos.',
  'Al revisar, una respuesta que nadie más tiene vale 10 puntos, y una repetida, 5; quien dijo «¡Basta!» gana 5 más si sus obligatorias valen. Si una no os vale, tocadla para protestar: con más de la mitad de los demás en contra, vale 0.',
  'Si la letra o las categorías no os gustan, quien dirige puede pedir otras al principio, antes de que nadie conteste. Tras la última ronda, gana quien más puntos tenga.',
  'La sala es para jugar desde los 7 años: quien tenga menos, que forme equipo con otro jugador. El equipo cuenta como uno solo.',
  'Con un solo móvil se juega en voz alta: por turnos, cada uno dice una palabra de la categoría que empiece por la letra, antes de que se acabe su tiempo. Los peques pueden usar cualquier letra.',
  'Quien lo consigue gana un punto y pasa el turno. Si se acaba el tiempo o la palabra no vale, es un fallo y salen otra letra y otra categoría.',
  'La partida de un solo móvil acaba cuando, entre todos, sumáis los fallos elegidos (10 si no se cambia). Gana quien más puntos tenga.',
]

export { motor, Opciones, reglas, Vista }
