import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Hay dos clases de preguntas: contar a ojo un montón de dibujos que solo se ven unos segundos, y adivinar un número (cuánto mide, cuántos hay, en qué año…).',
  'Cada uno da su número sin que los demás lo vean. No vale buscarlo.',
  'Quien más se acerque gana 2 puntos. Da igual pasarse que quedarse corto.',
  'Si alguien lo clava, son 3 puntos.',
  'Si dos se quedan a la misma distancia, puntúan los dos.',
  'Si juega algún peque, todas son de contar dibujos, con 20 como mucho, y se contesta tocando un número.',
]

export { motor, Opciones, reglas, Vista }
