import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)

const reglas = [
  'En cada ronda guía una persona. Sale una escala, por ejemplo de «Frío» a «Caliente», y solo quien guía ve dónde está el punto secreto.',
  'Quien guía dice en voz alta algo que caiga justo ahí. Si el punto está casi en «Caliente», podría decir «la sopa recién hecha».',
  'No vale decir números, ni «un poco más a la derecha», ni las palabras de la escala.',
  'Los demás mueven su marca hasta donde creen que está el punto.',
  'Muy cerca, 3 puntos; cerca, 2; no muy lejos, 1. Quien guía se lleva la media de los demás: le conviene dar una buena pista.',
  'Con peques, las escalas llevan dibujos y se pueden oír. Si a alguien no se le ocurre nada, puede pedir otra escala.',
]

export { motor, Opciones, reglas, Vista }
