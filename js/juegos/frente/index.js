import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Por turnos, cada jugador se pone el móvil tumbado en la frente, con la pantalla hacia los demás, y no puede mirarla.',
  'Los demás le dan pistas como hayáis elegido: con palabras (sin decirla ni usar otra de su familia), con mímica, tarareando o con sonidos.',
  'Si la aciertas, inclina el móvil hacia el suelo; para pasar, hacia el techo. Después, vuelve a ponerlo recto.',
  'También se puede tocar la pantalla: otra persona pulsa «Acierto» o «Paso».',
  'Al acabar el turno se ve la lista: si el móvil se equivocó, toca una carta para cambiarla entre acierto y paso.',
  'Cada turno dura 60 segundos (75 para peques y niños) y cada acierto vale un punto.',
  'Las palabras son de la edad de quien adivina. Los peques adivinan sin leer: la carta lleva un dibujo para quien da las pistas.',
  'Gana quien tenga más puntos al acabar todos los turnos.',
]

/** Con el móvil en la frente no hay cabecera. */
const pantallaCompleta = (vista) => vista.fase === 'cuenta' || vista.fase === 'juego'

export { motor, Opciones, pantallaCompleta, reglas, Vista }
