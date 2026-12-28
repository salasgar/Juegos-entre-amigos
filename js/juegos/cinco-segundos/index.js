import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Dejad el móvil en la mesa o que lo sujete quien no juega en ese turno.',
  'Sale el nombre de quien juega. Cuando esté a punto, pulsa «Comenzar».',
  'Aparece una condición, por ejemplo «cosas que no pueden ser de madera», y empieza la cuenta atrás.',
  'Tiene que decir en voz alta tres cosas que la cumplan antes de que suene la bocina.',
  'Cada uno juega a su nivel: los peques dicen solo dos cosas, tienen más tiempo y el móvil les lee la condición.',
  'Entre todos decidís si lo ha conseguido. «Sí» vale un punto.',
  'Gana quien tenga más puntos al acabar las rondas.',
]

export { motor, Opciones, reglas, Vista }
