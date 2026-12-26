// Ayudas para probar motores en Node: jugadores inventados y una partida simulada que vigila el contrato.
import assert from 'node:assert/strict'
import { crearAzar } from '../../js/nucleo/azar.js'
import { crearContexto } from '../../js/nucleo/contexto.js'
import { COLORES, EMOJIS } from '../../js/nucleo/jugadores.js'
import { crearMemoria } from '../../js/nucleo/memoria.js'

const NOMBRES = ['Ana', 'Leo', 'Marta', 'Hugo', 'Inés', 'Pablo', 'Vera', 'Bruno', 'Olga', 'Nico', 'Sara', 'Iker']

/** jugadoresDePrueba(5) o jugadoresDePrueba([1, 2, 4]) con los niveles. Los ids son 'j1', 'j2'… */
export function jugadoresDePrueba(cuantos) {
  const niveles = Array.isArray(cuantos) ? cuantos : Array.from({ length: cuantos }, (_, i) => [4, 1, 3, 2][i % 4])
  return niveles.map((nivel, i) => ({ id: `j${i + 1}`, nombre: NOMBRES[i], nivel, color: COLORES[i], emoji: EMOJIS[i] }))
}

/** Un `ctx` suelto, con el azar sembrado, para probar una función del motor por separado. */
export function ctxDePrueba({ semilla = 1, ahora = 1_000_000 } = {}) {
  return crearContexto({ azar: crearAzar(semilla), memoria: crearMemoria() })(ahora)
}

/**
 * Una partida simulada. En cada acción comprueba lo que promete todo motor: no muta el estado, el estado y las vistas
 * se pueden pasar a JSON, y no hay excepciones. El reloj solo avanza cuando se le dice.
 */
export function simular(motor, { jugadores = jugadoresDePrueba(4), opciones = {}, modo = 'mesa', semilla = 1 } = {}) {
  let ahora = 1_000_000
  const contexto = crearContexto({ azar: crearAzar(semilla), memoria: crearMemoria(), hora: () => ahora })
  const todas = { ...motor.opcionesPorDefecto({ jugadores, modo }), ...opciones }
  let estado = revisar(motor.crear({ jugadores, opciones: todas, modo }, contexto()))

  function revisar(nuevo) {
    const copia = JSON.parse(JSON.stringify(nuevo))
    assert.deepEqual(copia, nuevo, 'el estado tiene que sobrevivir a JSON (sin undefined, Map, Date ni funciones)')
    for (const id of [null, ...jugadores.map((j) => j.id)]) {
      const vista = motor.vistaDe(copia, id)
      assert.deepEqual(JSON.parse(JSON.stringify(vista)), vista, 'la vista tiene que sobrevivir a JSON')
    }
    return congelar(copia)
  }

  const partida = {
    get estado() { return estado },
    get ahora() { return ahora },
    get terminada() { return motor.terminado(estado) },
    get puntuaciones() { return motor.puntuaciones(estado) },
    get toca() { return modo === 'mesa' ? motor.aQuienToca(estado) : null },
    jugadores,
    vista: (id = null) => motor.vistaDe(estado, id),
    /** Aplica una acción. `de` = id del jugador, o null si viene de la pantalla común. Devuelve si ha cambiado algo. */
    enviar(accion, de = null, { anfitrion = modo === 'mesa' } = {}) {
      const antes = estado
      const nuevo = motor.aplicar(estado, { ...accion, de, anfitrion }, contexto())
      if (nuevo === antes) return false
      estado = revisar(nuevo)
      return true
    },
    /** Pasan `ms` milisegundos (los plazos no se disparan solos: para eso, `vencer`). */
    esperar(ms) { ahora += ms },
    /** Llega la hora del plazo que haya y se aplica su acción, como hace la plataforma. */
    vencer() {
      const plazo = motor.plazo(estado)
      assert.ok(plazo, 'no hay ningún plazo que vencer')
      ahora = Math.max(ahora, plazo.fin)
      assert.ok(partida.enviar(plazo.accion), 'el motor no ha hecho caso a su propio plazo')
    },
    /** Comprueba que una acción no cambia nada. */
    ignora(accion, de = null) {
      assert.equal(partida.enviar(accion, de), false, `tenía que ignorar ${JSON.stringify(accion)} de ${de}`)
    },
  }
  return partida
}

function congelar(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x)
    Object.values(x).forEach(congelar)
  }
  return x
}
