import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'En cada ronda, una persona adivina. Los demás ven una palabra secreta y cada uno escribe una pista de una sola palabra.',
  'Las pistas repetidas se borran, todas: ni la primera se salva. Hay que buscar una que ayude y que no se le ocurra a nadie más.',
  'No vale la propia palabra, ni otra de su familia, ni en otro idioma.',
  'Quien adivina ve las pistas que quedan y dice en voz alta su respuesta. Solo tiene un intento.',
  'Si acierta, gana 2 puntos, y 1 cada persona cuya pista no se ha borrado.',
  'Si no acierta, no gana nadie: aquí conviene ayudar.',
  'Es desde 7 años: hay que leer y escribir. Los más pequeños pueden formar equipo con alguien.',
]

export { motor, Opciones, reglas, Vista }
