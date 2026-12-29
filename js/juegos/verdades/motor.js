// Dos verdades y una trola: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: escribir (todos) → por cada autor: votar → [mesa: apuntar] → resultado → … → fin
// En sala, «escribir» y «votar» son simultáneas. En mesa se escribe pasando el móvil y se vota con los dedos.
import ideas from '../../../datos/verdades.js'

export const MAXIMO = 80

export default {
  id: 'verdades',

  opcionesPorDefecto() {
    return { rondas: 1 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    return aEscribir({
      modo,
      ids,
      rondas: Math.min(3, Math.max(1, Math.round(opciones.rondas) || 1)),
      ronda: 0,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'escribir/escribir': return escribir(estado, accion, ctx)
      case 'escribir/forzar': return manda && Object.keys(estado.frases).length ? aVotar(estado, ctx) : estado
      case 'votar/votar': return votar(estado, accion.de, accion.i)
      case 'votar/ver': return manda && estado.modo === 'mesa' ? { ...estado, fase: 'apuntar' } : estado
      case 'votar/forzar': return manda && estado.modo === 'sala' ? contar(estado) : estado
      case 'apuntar/aciertan': return manda ? apuntar(estado, accion.ids) : estado
      case 'resultado/seguir': return manda ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, rondas, puntos, orden, turno, votos } = estado
    const vista = { fase, ronda, rondas, puntos }
    if (fase === 'escribir') return { ...vista, ideas: estado.ideas[id] ?? [], listos: estado.ids.filter((x) => x in estado.frases) }
    if (fase === 'fin') return vista
    const autor = orden[turno]
    const { textos, trola } = estado.frases[autor]
    const comun = { ...vista, autor, textos, turno: turno + 1, turnos: orden.length }
    // Su autor sabe cuál es, pero no hace falta mandársela: ni siquiera a él.
    if (fase === 'votar') return { ...comun, listos: estado.ids.filter((x) => x in votos), mio: votos[id] ?? null }
    if (fase === 'apuntar') return { ...comun, trola }
    return { ...comun, trola, votos, aciertan: estado.aciertan, enganados: estado.enganados }
  },

  aQuienToca(estado) {
    const id = estado.fase === 'escribir' && estado.ids.find((x) => !(x in estado.frases))
    return id ? { id, privado: true } : null
  },

  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function aEscribir(estado, ctx) {
  const suyas = ctx.elegir('verdades', ideas, Math.min(ideas.length, estado.ids.length * 3))
  return {
    ...estado,
    fase: 'escribir',
    ronda: estado.ronda + 1,
    ideas: Object.fromEntries(estado.ids.map((id, i) => [id, [0, 1, 2].map((k) => suyas[(i * 3 + k) % suyas.length])])),
    frases: {}, // { id: { textos: [tres, ya revueltas], trola: cuál } }
    orden: [],
    turno: 0,
    votos: {},
    aciertan: [],
    enganados: 0,
  }
}

function escribir(estado, { de, verdades, trola }, ctx) {
  if (!estado.ids.includes(de) || de in estado.frases) return estado
  if (!Array.isArray(verdades) || verdades.length !== 2) return estado
  const limpias = [...verdades, trola].map((t) => (typeof t === 'string' ? t.trim().replace(/\s+/g, ' ').slice(0, MAXIMO) : ''))
  if (limpias.some((t) => !t)) return estado
  const lugares = ctx.azar.barajar([0, 1, 2]) // la 2 es la trola
  const frases = { ...estado.frases, [de]: { textos: lugares.map((k) => limpias[k]), trola: lugares.indexOf(2) } }
  const nuevo = { ...estado, frases }
  return estado.ids.every((id) => id in frases) ? aVotar(nuevo, ctx) : nuevo
}

const aVotar = (estado, ctx) => ({ ...estado, fase: 'votar', orden: ctx.azar.barajar(Object.keys(estado.frases)), turno: 0, votos: {} })

const autorDe = ({ orden, turno }) => orden[turno]

function votar(estado, de, i) {
  if (estado.modo !== 'sala' || !estado.ids.includes(de) || de === autorDe(estado) || de in estado.votos || ![0, 1, 2].includes(i)) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: i } }
  return estado.ids.every((id) => id === autorDe(estado) || id in nuevo.votos) ? contar(nuevo) : nuevo
}

function contar(estado) {
  const { trola } = estado.frases[autorDe(estado)]
  const votantes = estado.ids.filter((id) => id in estado.votos)
  const aciertan = votantes.filter((id) => estado.votos[id] === trola)
  return puntuar(estado, aciertan, votantes.length - aciertan.length)
}

function apuntar(estado, lista) {
  if (!Array.isArray(lista)) return estado
  const otros = estado.ids.filter((id) => id !== autorDe(estado))
  const aciertan = otros.filter((id) => lista.includes(id))
  return puntuar(estado, aciertan, otros.length - aciertan.length)
}

function puntuar(estado, aciertan, enganados) {
  const puntos = { ...estado.puntos }
  for (const id of aciertan) puntos[id] += 1
  puntos[autorDe(estado)] += enganados
  return { ...estado, fase: 'resultado', aciertan, enganados, puntos }
}

function siguiente(estado, ctx) {
  if (estado.turno + 1 < estado.orden.length) return { ...estado, fase: 'votar', turno: estado.turno + 1, votos: {}, aciertan: [], enganados: 0 }
  return estado.ronda >= estado.rondas ? { ...estado, fase: 'fin' } : aEscribir(estado, ctx)
}
