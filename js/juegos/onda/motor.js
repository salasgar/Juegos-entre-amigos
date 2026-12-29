// En la misma onda: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: pista (solo quien guía ve el punto) → marcar (los demás) → resultado; al acabar la última, fin.
// En sala, «marcar» es simultánea. En mesa, el móvil pasa de uno a otro.
import escalas from '../../../datos/onda.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

/** Las franjas alrededor del punto: hasta esa distancia (de 0 a 100), esos puntos. */
export const FRANJAS = [[5, 3], [12, 2], [20, 1]]
export const puntosPor = (distancia) => FRANJAS.find(([hasta]) => distancia <= hasta)?.[1] ?? 0

export default {
  id: 'onda',

  opcionesPorDefecto({ jugadores }) {
    return { vueltas: jugadores.length <= 4 ? 2 : 1 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const vueltas = Math.min(3, Math.max(1, Math.round(opciones.vueltas) || 1))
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
    const guia = accion.de === estado.guia
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'pista/otra': return guia ? repartir(estado, ctx) : estado
      case 'pista/lista': return guia ? { ...estado, fase: 'marcar' } : estado
      case 'pista/forzar': return accion.anfitrion ? siguiente(estado, ctx) : estado // quien guía no está: se salta su ronda
      case 'marcar/marcar': return marcar(estado, accion.de, accion.valor)
      case 'marcar/forzar': return accion.anfitrion ? aResultado(estado) : estado
      case 'resultado/seguir': return accion.anfitrion ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, total, guia, escala, marcas, puntos } = estado
    const vista = { fase, ronda, total, guia, escala, puntos, peque: estado.nivel === 1 }
    if (fase === 'resultado' || fase === 'fin') return { ...vista, objetivo: estado.objetivo, marcas, ganan: estado.ganan }
    return {
      ...vista,
      objetivo: id === guia ? estado.objetivo : null,
      listos: estado.ids.filter((x) => x in marcas), // quiénes, no dónde
      miMarca: marcas[id] ?? null,
    }
  },

  aQuienToca(estado) {
    if (estado.fase === 'pista') return { id: estado.guia, privado: true }
    const id = estado.fase === 'marcar' && quienesMarcan(estado).find((x) => !(x in estado.marcas))
    return id ? { id, privado: false } : null
  },

  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

/** Todos menos quien guía, empezando por quien tiene al lado. */
function quienesMarcan({ ids, guia }) {
  const i = ids.indexOf(guia)
  return [...ids.slice(i + 1), ...ids.slice(0, i)]
}

function nuevaRonda(estado, ctx) {
  return repartir({ ...estado, fase: 'pista', ronda: estado.ronda + 1, guia: estado.ids[estado.ronda % estado.ids.length], marcas: {}, ganan: {} }, ctx)
}

function repartir(estado, ctx) {
  return { ...estado, escala: ctx.elegir(`onda.${estado.nivel}`, escalas[estado.nivel]), objetivo: 5 + ctx.azar.entero(91) }
}

function marcar(estado, de, valor) {
  if (!quienesMarcan(estado).includes(de) || de in estado.marcas) return estado
  if (!Number.isFinite(valor) || valor < 0 || valor > 100) return estado
  const nuevo = { ...estado, marcas: { ...estado.marcas, [de]: Math.round(valor) } }
  return quienesMarcan(estado).every((id) => id in nuevo.marcas) ? aResultado(nuevo) : nuevo
}

function aResultado(estado) {
  const ganan = Object.fromEntries(Object.entries(estado.marcas).map(([id, v]) => [id, puntosPor(Math.abs(v - estado.objetivo))]))
  const suyos = Object.values(ganan)
  ganan[estado.guia] = suyos.length ? Math.round(suyos.reduce((a, b) => a + b, 0) / suyos.length) : 0
  const puntos = { ...estado.puntos }
  for (const [id, n] of Object.entries(ganan)) puntos[id] += n
  return { ...estado, fase: 'resultado', ganan, puntos }
}

function siguiente(estado, ctx) {
  return estado.ronda >= estado.total ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx)
}
