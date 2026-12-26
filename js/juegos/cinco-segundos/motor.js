// Cinco Segundos: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: turno → (lectura, si es de nivel 1) → reto → veredicto → turno del siguiente… → fin
import condiciones from '../../../datos/cinco-segundos.js'

/** Cuántas cosas y cuántos segundos, según el nivel. */
const POR_NIVEL = {
  1: { cosas: 2, segundos: 10 },
  2: { cosas: 3, segundos: 7 },
  3: { cosas: 3, segundos: 5 },
  4: { cosas: 3, segundos: 5 },
}

/** Si la vista no avisa de que ha acabado de leer (se cerró, no hay voz…), la cuenta atrás empieza sola. */
const LECTURA_MAXIMA = 20_000

export default {
  id: 'cinco-segundos',

  opcionesPorDefecto() {
    return { rondas: 3, tiempo: 'edad', rebote: false }
  },

  crear({ jugadores, opciones, modo }) {
    return {
      modo,
      opciones,
      jugadores: jugadores.map(({ id, nivel }) => ({ id, nivel })),
      fase: 'turno',
      ronda: 1,
      turno: 0, // índice de quien tiene el turno
      rebote: false, // ¿está el siguiente intentando robarle el punto?
      reto: null, // { texto, cosas, segundos }
      plazo: null, // { fin, total }
      ultimo: null, // { id, logrado } del veredicto anterior
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'turno/comenzar': return comenzar(estado, ctx)
      case 'lectura/leido': return empezarCuentaAtras(estado, ctx)
      case 'reto/tiempo': return ctx.ahora >= estado.plazo.fin ? aVeredicto(estado) : estado
      case 'reto/parar': return aVeredicto(estado)
      case 'veredicto/veredicto': return typeof accion.logrado === 'boolean' ? juzgar(estado, accion.logrado) : estado
      default: return estado // una acción que no toca no hace nada
    }
  },

  // Todo se juega en la pantalla común, así que todos ven lo mismo. No hay secretos.
  vistaDe(estado) {
    const { fase, ronda, reto, plazo, ultimo, puntos } = estado
    return {
      fase,
      ronda,
      rondas: estado.opciones.rondas,
      quien: quienJuega(estado).id,
      robaA: estado.rebote ? estado.jugadores[estado.turno].id : null,
      enVozAlta: quienJuega(estado).nivel === 1,
      reto: fase === 'turno' && !estado.rebote ? null : reto,
      plazo,
      ultimo,
      puntos,
    }
  },

  aQuienToca: () => null,

  plazo({ fase, plazo }) {
    if (fase === 'lectura') return { fin: plazo.fin, accion: { tipo: 'leido' } }
    if (fase === 'reto') return { fin: plazo.fin, accion: { tipo: 'tiempo' } }
    return null
  },

  terminado: (estado) => estado.fase === 'fin',

  puntuaciones: (estado) => estado.puntos,
}

/** Quien contesta ahora: el del turno o, si es un rebote, el siguiente. */
function quienJuega({ jugadores, turno, rebote }) {
  return jugadores[(turno + (rebote ? 1 : 0)) % jugadores.length]
}

function comenzar(estado, ctx) {
  const { nivel } = quienJuega(estado)
  const { cosas, segundos } = POR_NIVEL[nivel]
  const { tiempo } = estado.opciones
  const reto = {
    // En un rebote se repite la condición, pero con las cosas y el tiempo de quien roba.
    texto: estado.rebote ? estado.reto.texto : ctx.elegir(`cinco-segundos.${nivel}`, condiciones[nivel]),
    cosas,
    segundos: tiempo === 'edad' ? segundos : tiempo,
  }
  const conReto = { ...estado, reto }
  // A los peques se les lee antes de que corra el tiempo.
  return nivel === 1
    ? { ...conReto, fase: 'lectura', plazo: { fin: ctx.ahora + LECTURA_MAXIMA, total: LECTURA_MAXIMA } }
    : empezarCuentaAtras(conReto, ctx)
}

function empezarCuentaAtras(estado, ctx) {
  const total = estado.reto.segundos * 1000
  return { ...estado, fase: 'reto', plazo: { fin: ctx.ahora + total, total } }
}

const aVeredicto = (estado) => ({ ...estado, fase: 'veredicto', plazo: null })

function juzgar(estado, logrado) {
  const { id } = quienJuega(estado)
  const tras = {
    ...estado,
    ultimo: { id, logrado },
    puntos: logrado ? { ...estado.puntos, [id]: estado.puntos[id] + 1 } : estado.puntos,
  }
  if (!logrado && estado.opciones.rebote && !estado.rebote) return { ...tras, fase: 'turno', rebote: true }
  return siguienteTurno(tras)
}

function siguienteTurno(estado) {
  const turno = (estado.turno + 1) % estado.jugadores.length
  const ronda = estado.ronda + (turno === 0 ? 1 : 0)
  if (ronda > estado.opciones.rondas) return { ...estado, fase: 'fin', rebote: false, reto: null }
  return { ...estado, fase: 'turno', turno, ronda, rebote: false, reto: null }
}
