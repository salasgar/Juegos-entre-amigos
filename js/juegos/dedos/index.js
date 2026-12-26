import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Poned el móvil en el centro de la mesa. Cada uno toca solo su trozo de pantalla, el de su color.',
  'Antes de cada prueba, la pantalla enseña qué hay que hacer.',
  'Semáforo, El intruso y ¿Verdad?: toca antes que nadie, pero si te adelantas quedas fuera.',
  'Cuenta a ciegas: toca justo cuando el contador llegue a cero, aunque ya no lo veas.',
  'Machaca: toca todo lo deprisa que puedas. Suelta a tiempo: aguanta el dedo y levántalo justo antes de que se llene la barra.',
  'En cada prueba hay 3 puntos para quien gane, 2 para quien quede segundo y 1 para el tercer puesto.',
  'Los peques y los niños juegan con ventaja. Se puede quitar en las opciones.',
]

// Mientras se juega, los dedos necesitan toda la pantalla.
const pantallaCompleta = (vista) => vista.fase === 'anuncio' || vista.fase === 'juego'

export { motor, Opciones, pantallaCompleta, reglas, Vista }
