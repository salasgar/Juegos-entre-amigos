// ¿Qué prefieres?: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Sala: elegir (todos a la vez: el protagonista, lo suyo; los demás, lo que creen) → resultado → …
// Mesa: elegir (solo el protagonista, en privado) → adivinar (todos a la vez, con el dedo) → apuntar (quién ha acertado) → resultado → …
import dilemas from '../../../datos/prefieres.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

export default {
  id: 'prefieres',

  opcionesPorDefecto({ jugadores }) {
    return { vueltas: jugadores.length <= 3 ? 3 : jugadores.length <= 7 ? 2 : 1 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const vueltas = Math.min(5, Math.max(1, Math.round(opciones.vueltas) || 1))
    return nuevaRonda({
      modo,
      ids,
      nivel: nivelDelGrupo(jugadores),
      total: vueltas * ids.length,
      ronda: 0,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    const esProta = accion.de === estado.prota
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'elegir/elegir': return elegir(estado, accion.de, accion.opcion)
      case 'elegir/otra': return esProta && !(accion.de in estado.elecciones) ? repartir(estado, ctx) : estado
      // Sin la elección del protagonista no hay ronda; con ella, cuentan las respuestas que haya.
      case 'elegir/forzar': return !manda ? estado : estado.prota in estado.elecciones ? resolver(estado) : siguiente(estado, ctx)
      case 'adivinar/ver': return manda ? { ...estado, fase: 'apuntar' } : estado
      case 'apuntar/aciertan': return manda ? apuntar(estado, accion.ids) : estado
      case 'resultado/seguir': return manda ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, total, prota, dilema, elecciones, puntos } = estado
    const vista = { fase, ronda, total, prota, dilema, puntos, peque: estado.nivel === 1 }
    if (fase === 'elegir') return { ...vista, listos: estado.ids.filter((x) => x in elecciones), mia: elecciones[id] ?? null }
    if (fase === 'apuntar') return { ...vista, eleccion: elecciones[prota] }
    if (fase === 'resultado') return { ...vista, eleccion: elecciones[prota], aciertan: estado.aciertan }
    return vista
  },

  aQuienToca: (estado) => (estado.fase === 'elegir' ? { id: estado.prota, privado: true } : null),
  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function nuevaRonda(estado, ctx) {
  return repartir({ ...estado, fase: 'elegir', ronda: estado.ronda + 1, prota: estado.ids[estado.ronda % estado.ids.length], aciertan: [] }, ctx)
}

const repartir = (estado, ctx) => ({ ...estado, dilema: ctx.elegir(`prefieres.${estado.nivel}`, dilemas[estado.nivel]), elecciones: {} })

function elegir(estado, de, opcion) {
  if (!estado.ids.includes(de) || de in estado.elecciones || (opcion !== 0 && opcion !== 1)) return estado
  const nuevo = { ...estado, elecciones: { ...estado.elecciones, [de]: opcion } }
  if (estado.modo === 'mesa') return de === estado.prota ? { ...nuevo, fase: 'adivinar' } : estado
  return estado.ids.every((id) => id in nuevo.elecciones) ? resolver(nuevo) : nuevo
}

function resolver(estado) {
  const { ids, prota, elecciones } = estado
  return puntuar(estado, ids.filter((id) => id !== prota && elecciones[id] === elecciones[prota]))
}

const apuntar = (estado, lista) =>
  (Array.isArray(lista) ? puntuar(estado, estado.ids.filter((id) => id !== estado.prota && lista.includes(id))) : estado)

function puntuar(estado, aciertan) {
  const puntos = { ...estado.puntos }
  for (const id of aciertan) puntos[id] += 1
  return { ...estado, fase: 'resultado', aciertan, puntos }
}

const siguiente = (estado, ctx) => (estado.ronda >= estado.total ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx))
