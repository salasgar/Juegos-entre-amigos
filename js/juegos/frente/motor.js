// En la frente: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: turno → cuenta (3-2-1) → juego → resumen → turno del siguiente… → fin
import mazos from '../../../datos/frente.js'

/** Las opciones de «modo de pista» y el mazo del que sale cada una; «mezcla» usa todos. */
export const PISTAS = { palabras: ['palabras'], mimica: ['mimica'], tararear: ['canciones'], sonidos: ['sonidos'], mezcla: ['palabras', 'mimica', 'canciones', 'sonidos'] }

export const CUENTA = 3000

/** Duración del turno según el nivel de quien adivina. */
export const segundosDeNivel = (nivel) => (nivel <= 2 ? 75 : 60)

export default {
  id: 'frente',

  opcionesPorDefecto() {
    return { pistas: 'palabras', turnos: 2 }
  },

  crear({ jugadores, opciones, modo }) {
    const turnos = Math.min(3, Math.max(1, Math.trunc(Number(opciones.turnos)) || 2))
    return {
      modo,
      opciones: { pistas: Object.hasOwn(PISTAS, opciones.pistas) ? opciones.pistas : 'palabras', turnos },
      jugadores: jugadores.map(({ id, nivel }) => ({ id, nivel })),
      fase: 'turno',
      turno: 0, // número de turno desde el principio de la partida
      carta: null, // { texto, mazo, n }
      cartas: 0, // cuántas cartas han salido; sirve para numerarlas
      salidas: [], // textos que ya han salido en esta partida
      acertadas: [], // del turno en curso
      pasadas: [],
      sinContestar: null, // la carta que estaba en pantalla al acabarse el tiempo
      plazo: null, // { fin, total }
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'turno/comenzar':
        return { ...estado, fase: 'cuenta', acertadas: [], pasadas: [], plazo: { fin: ctx.ahora + CUENTA, total: CUENTA } }
      case 'cuenta/jugar': return ctx.ahora >= estado.plazo.fin ? empezar(estado, ctx) : estado
      case 'juego/acierto': return responder(estado, accion, ctx, 'acertadas')
      case 'juego/paso': return responder(estado, accion, ctx, 'pasadas')
      case 'juego/tiempo':
        return ctx.ahora >= estado.plazo.fin ? { ...estado, fase: 'resumen', sinContestar: estado.carta.texto, carta: null, plazo: null } : estado
      case 'resumen/cambiar': return cambiar(estado, accion)
      case 'resumen/seguir': return siguienteTurno(estado)
      default: return estado
    }
  },

  // El móvil está en la frente de quien adivina: todos los demás ven la carta. No hay más secretos que ese.
  vistaDe(estado) {
    const { fase, turno, carta, acertadas, pasadas, plazo, puntos, opciones, jugadores } = estado
    const sinContestar = fase === 'resumen' ? estado.sinContestar ?? null : null
    const quien = quienJuega(estado)
    return {
      fase,
      turno: turno + 1,
      turnos: totalDeTurnos(estado),
      quien: quien.id,
      segundos: segundosDeNivel(quien.nivel),
      pistas: opciones.pistas,
      carta,
      acertadas,
      pasadas,
      sinContestar,
      plazo,
      puntos,
      ultimo: turno + 1 >= jugadores.length * opciones.turnos,
    }
  },

  aQuienToca: () => null,

  plazo({ fase, plazo }) {
    if (fase === 'cuenta') return { fin: plazo.fin, accion: { tipo: 'jugar' } }
    if (fase === 'juego') return { fin: plazo.fin, accion: { tipo: 'tiempo' } }
    return null
  },

  terminado: (estado) => estado.fase === 'fin',

  puntuaciones: (estado) => estado.puntos,
}

const quienJuega = ({ jugadores, turno }) => jugadores[turno % jugadores.length]
const totalDeTurnos = ({ jugadores, opciones }) => jugadores.length * opciones.turnos

function empezar(estado, ctx) {
  const total = segundosDeNivel(quienJuega(estado).nivel) * 1000
  return conCartaNueva({ ...estado, fase: 'juego', plazo: { fin: ctx.ahora + total, total } }, ctx)
}

/** La carta siguiente, del nivel de quien adivina y sin repetir en la partida. */
function conCartaNueva(estado, ctx) {
  const { nivel } = quienJuega(estado)
  const posibles = PISTAS[estado.opciones.pistas]
  const mazo = posibles.length > 1 ? ctx.azar.elegir(posibles) : posibles[0]
  const lista = mazos[mazo][nivel]
  const usadas = new Set(estado.salidas)
  const libres = lista.filter((t) => !usadas.has(t))
  const texto = ctx.elegir(`frente.${mazo}.${nivel}`, libres.length ? libres : lista)
  const n = estado.cartas + 1
  return { ...estado, carta: { texto, mazo, n }, cartas: n, salidas: [...estado.salidas, texto] }
}

/** `accion.carta` es el número de la carta que se contesta: así un doble aviso no se lleva dos. */
function responder(estado, accion, ctx, lista) {
  if (accion.carta !== estado.carta.n || ctx.ahora >= estado.plazo.fin) return estado
  const { id } = quienJuega(estado)
  const puntos = lista === 'acertadas' ? { ...estado.puntos, [id]: estado.puntos[id] + 1 } : estado.puntos
  return conCartaNueva({ ...estado, puntos, [lista]: [...estado[lista], estado.carta.texto] }, ctx)
}

/** En el resumen, una carta pasa de acierto a paso o al revés (el sensor falla a veces) y los puntos se recalculan. */
function cambiar(estado, { lista: de, i }) {
  if (de !== 'acertadas' && de !== 'pasadas') return estado
  if (!Number.isInteger(i) || i < 0 || i >= estado[de].length) return estado
  const a = de === 'acertadas' ? 'pasadas' : 'acertadas'
  const { id } = quienJuega(estado)
  return {
    ...estado,
    [de]: estado[de].filter((_, k) => k !== i),
    [a]: [...estado[a], estado[de][i]],
    puntos: { ...estado.puntos, [id]: estado.puntos[id] + (a === 'acertadas' ? 1 : -1) },
  }
}

function siguienteTurno(estado) {
  const turno = estado.turno + 1
  if (turno >= totalDeTurnos(estado)) return { ...estado, fase: 'fin' }
  return { ...estado, fase: 'turno', turno, acertadas: [], pasadas: [], sinContestar: null }
}
