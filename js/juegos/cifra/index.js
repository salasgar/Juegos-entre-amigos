import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'Te toca un número al que llegar y unas fichas con números. Cada ficha se usa como mucho una vez.',
  'Toca una ficha, una operación y otra ficha: sale una ficha nueva. No valen los ceros, los negativos ni las divisiones que no sean exactas.',
  'Los peques solo suman: tocan fichas y se van juntando hasta llegar.',
  'Si das con el número, se entrega solo. Si no, «Me planto» entrega lo más cerca que hayas estado.',
  'Exacto son 10 puntos; cerca, menos. Los que lo clavan gastando menos parte de su tiempo se llevan 3, 2 y 1 puntos más.',
  'Cada uno tiene un reto de su edad. En un solo móvil jugáis por turnos, y los demás miran sin soplar.',
]

export { motor, Opciones, reglas, Vista }
