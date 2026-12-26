// El modo «un solo móvil»: corre un motor en este móvil, decide a quién se le enseña la pantalla y guarda la partida.
import { crearContexto } from './nucleo/contexto.js'
import { crearTemporizador } from './nucleo/temporizador.js'

/**
 * @param motor     el motor del juego (contrato de GUIA-JUEGO.md)
 * @param estado    para seguir una partida guardada; sin él, se crea una nueva
 * @param alCambiar se llama tras cada cambio con el estado (guardar y repintar)
 */
export function crearMesa({ motor, jugadores, opciones, estado, alCambiar = () => {}, hora = Date.now, contexto = crearContexto({ hora }) }) {
  const temporizador = crearTemporizador(hora)
  let actual = estado ?? motor.crear({ jugadores, opciones, modo: 'mesa' }, contexto())
  let destapado = null // a quién se le ha quitado ya la cortina
  let cerrada = false

  function enviar(accion, de = null) {
    if (cerrada) return
    let nuevo = actual
    try {
      nuevo = motor.aplicar(actual, { ...accion, de, anfitrion: true }, contexto())
    } catch (error) {
      console.error(`El motor «${motor.id}» ha fallado con la acción ${JSON.stringify(accion)}:`, error)
    }
    if (nuevo === actual) return
    actual = nuevo
    alMoverse()
  }

  function alMoverse() {
    const toca = motor.aQuienToca(actual)
    if (!toca?.privado || toca.id !== destapado) destapado = null
    alCambiar(actual)
    ponerPlazo()
  }

  function ponerPlazo() {
    const plazo = motor.terminado(actual) ? null : motor.plazo(actual)
    if (!plazo) return temporizador.quitar()
    temporizador.poner(plazo.fin, () => {
      const antes = actual
      enviar(plazo.accion)
      if (actual === antes) console.error(`El motor «${motor.id}» no ha hecho caso a su propio plazo:`, plazo.accion)
    })
  }

  ponerPlazo()

  return {
    get estado() { return actual },
    get terminada() { return motor.terminado(actual) },
    /** Qué hay que enseñar: { cortina: jugador } o { yo: jugador | null, vista }. */
    pantalla() {
      const toca = motor.aQuienToca(actual)
      const yo = toca ? jugadores.find((j) => j.id === toca.id) : null
      if (toca?.privado && destapado !== toca.id) return { cortina: yo }
      return { yo, vista: motor.vistaDe(actual, yo?.id ?? null) }
    },
    /** El jugador ya tiene el móvil: se quita la cortina y el motor recibe `{ tipo: 'destapar', de }`. */
    destapar() {
      const toca = motor.aQuienToca(actual)
      if (!toca?.privado || destapado === toca.id) return
      destapado = toca.id
      const antes = actual
      enviar({ tipo: 'destapar' }, toca.id)
      if (actual === antes) alCambiar(actual)
    },
    enviar,
    cerrar() {
      cerrada = true
      temporizador.quitar()
    },
  }
}
