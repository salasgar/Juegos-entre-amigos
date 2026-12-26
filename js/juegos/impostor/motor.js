// El Impostor: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: palabra → pistas (una o varias tandas) → voto → resultado; al acabar la última ronda, fin.
// En sala, «palabra» y «voto» son simultáneas: cada uno en su móvil. En mesa, el móvil pasa de uno a otro con cortina.
import parejas from '../../../datos/impostor.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

export default {
  id: 'impostor',

  opcionesPorDefecto() {
    return { rondas: 5, tandas: 2, nivel: 'grupo' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    return nuevaRonda({
      modo,
      opciones,
      ids: jugadores.map((j) => j.id),
      // Los peques juegan con ayuda de un mayor: no bajan el nivel de los demás.
      nivel: opciones.nivel === 'grupo' ? nivelDelGrupo(jugadores, { desde: 2 }) : opciones.nivel,
      ronda: 0,
      empieza: ctx.azar.entero(jugadores.length), // índice de quien da la primera pista; va rotando
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'palabra/listo': return estarListo(estado, accion.de)
      case 'palabra/forzar': return accion.anfitrion ? aPistas(estado) : estado
      case 'pistas/seguir': return accion.anfitrion && !estado.repasa ? siguienteTanda(estado) : estado
      case 'pistas/repasar': return estado.modo === 'mesa' && estado.ids.includes(accion.id) ? { ...estado, repasa: accion.id } : estado
      case 'pistas/listo': return estado.repasa ? { ...estado, repasa: null } : estado
      case 'voto/votar': return votar(estado, accion.de, accion.id)
      case 'voto/forzar': return accion.anfitrion ? aResultado(estado) : estado
      case 'resultado/seguir': return accion.anfitrion ? siguienteRonda(estado, ctx) : estado
      default: return estado
    }
  },

  // Nadie sabe quién es el impostor, tampoco él: hasta el resultado, su vista es igual que la de los demás.
  vistaDe(estado, id) {
    const { fase, ronda, tanda, ids, puntos } = estado
    const vista = {
      fase,
      ronda,
      rondas: estado.opciones.rondas,
      tanda,
      tandas: estado.opciones.tandas,
      empieza: ids[estado.empieza],
      puntos,
    }
    if (fase === 'resultado' || fase === 'fin') {
      return { ...vista, impostor: estado.impostor, palabras: estado.palabras, votos: estado.votos, aciertan: aciertan(estado) }
    }
    return {
      ...vista,
      palabra: ids.includes(id) ? palabraDe(estado, id) : null,
      repasa: estado.repasa === id && id !== null,
      listos: estado.listos,
      hanVotado: ids.filter((x) => x in estado.votos), // quiénes, no a quién
      miVoto: estado.votos[id] ?? null,
    }
  },

  aQuienToca(estado) {
    const { fase, ids, listos, votos, repasa } = estado
    const id = fase === 'palabra' ? ids.find((x) => !listos.includes(x)) : fase === 'voto' ? ids.find((x) => !(x in votos)) : repasa
    return id ? { id, privado: true } : null
  },

  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

const palabraDe = ({ impostor, palabras }, id) => (id === impostor ? palabras.impostor : palabras.comun)

/** Los que han votado al impostor, incluido él si se ha votado a sí mismo. */
const aciertan = ({ ids, votos, impostor }) => ids.filter((id) => votos[id] === impostor)

function nuevaRonda(estado, ctx) {
  const { a, b } = ctx.elegir(`impostor.${estado.nivel}`, parejas[estado.nivel])
  const [comun, otra] = ctx.azar.barajar([a, b])
  return {
    ...estado,
    fase: 'palabra',
    ronda: estado.ronda + 1,
    tanda: 1,
    impostor: ctx.azar.elegir(estado.ids), // se sortea en cada ronda y puede repetir
    palabras: { comun, impostor: otra },
    listos: [], // quiénes han visto ya su palabra
    repasa: null, // en mesa, quien ha pedido ver otra vez la suya
    votos: {}, // { quién vota: a quién }
  }
}

function estarListo(estado, id) {
  if (!estado.ids.includes(id) || estado.listos.includes(id)) return estado
  const listos = [...estado.listos, id]
  return listos.length === estado.ids.length ? aPistas({ ...estado, listos }) : { ...estado, listos }
}

const aPistas = (estado) => ({ ...estado, fase: 'pistas' })

function siguienteTanda(estado) {
  return estado.tanda < estado.opciones.tandas ? { ...estado, tanda: estado.tanda + 1 } : { ...estado, fase: 'voto' }
}

function votar(estado, de, a) {
  if (!estado.ids.includes(de) || !estado.ids.includes(a) || estado.votos[de] === a) return estado
  const votos = { ...estado.votos, [de]: a }
  const nuevo = { ...estado, votos }
  return estado.ids.every((id) => id in votos) ? aResultado(nuevo) : nuevo
}

function aResultado(estado) {
  const puntos = { ...estado.puntos }
  for (const id of aciertan(estado)) puntos[id] += 1
  return { ...estado, fase: 'resultado', puntos }
}

function siguienteRonda(estado, ctx) {
  if (estado.ronda >= estado.opciones.rondas) return { ...estado, fase: 'fin' }
  return nuevaRonda({ ...estado, empieza: (estado.empieza + 1) % estado.ids.length }, ctx)
}
