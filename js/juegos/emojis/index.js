import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'En cada ronda, a una persona le sale un título secreto: un cuento, una película, un refrán…',
  'Tiene que contarlo eligiendo hasta seis emojis. Ni una letra, ni una palabra, ni un gesto.',
  'Con un solo móvil, los demás dicen lo que creen que es; tocad a quien lo diga primero. Valen todos los intentos que queráis.',
  'En una sala, cada uno elige en su móvil entre seis títulos.',
  'Quien acierta gana 2 puntos. Quien ha puesto los emojis gana 1 por cada persona que acierta, hasta 3.',
  'Es desde 7 años: hay que leer. Los más pequeños pueden formar equipo con alguien y elegir los dibujos.',
]

export { motor, Opciones, reglas, Vista }
