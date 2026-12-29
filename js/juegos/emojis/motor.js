// Dilo con emojis: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: componer (en privado, quien tiene el título) → adivinar → resultado → … → fin
// En mesa, los demás lo dicen en voz alta y se toca a quien acierta primero. En sala, cada uno elige entre seis títulos.
import titulos, { PALETA } from '../../../datos/emojis.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

export const MAXIMO = 6
const OPCIONES = 6
const validos = new Set(PALETA)

export default {
  id: 'emojis',

  opcionesPorDefecto({ jugadores }) {
    return { vueltas: jugadores.length <= 5 ? 2 : 1 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const vueltas = Math.min(4, Math.max(1, Math.round(opciones.vueltas) || 1))
    return nuevaRonda({
      modo,
      ids,
      nivel: Math.max(2, nivelDelGrupo(jugadores, { desde: 2 })),
      total: vueltas * ids.length,
      ronda: 0,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'componer/otro': return accion.de === estado.autor ? repartir(estado, ctx) : estado
      case 'componer/enviar': return accion.de === estado.autor ? enviar(estado, accion.emojis) : estado
      case 'componer/forzar': return manda ? siguiente(estado, ctx) : estado // no está: se salta su ronda
      case 'adivinar/acierta': return manda && estado.modo === 'mesa' ? acierta(estado, accion.id) : estado
      case 'adivinar/responder': return responder(estado, accion.de, accion.i)
      case 'adivinar/forzar': return manda && estado.modo === 'sala' ? contar(estado) : estado
      case 'resultado/seguir': return manda ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, modo, ronda, total, autor, titulo, emojis, opciones, respuestas, puntos } = estado
    const vista = { fase, ronda, total, autor, puntos, clase: titulo.c }
    if (fase === 'componer') return { ...vista, titulo: id === autor ? titulo.t : null }
    if (fase === 'adivinar') {
      return {
        ...vista,
        emojis,
        opciones: modo === 'sala' ? opciones : null, // sin decir cuál es
        listos: estado.ids.filter((x) => x in respuestas),
        mia: respuestas[id] ?? null,
      }
    }
    return { ...vista, emojis, titulo: titulo.t, aciertan: estado.aciertan }
  },

  aQuienToca: (estado) => (estado.fase === 'componer' ? { id: estado.autor, privado: true } : null),
  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function nuevaRonda(estado, ctx) {
  const ronda = estado.ronda + 1
  return repartir({ ...estado, fase: 'componer', ronda, autor: estado.ids[(ronda - 1) % estado.ids.length], emojis: [], respuestas: {}, aciertan: [] }, ctx)
}

function repartir(estado, ctx) {
  const lista = titulos[estado.nivel]
  const titulo = ctx.elegir(`emojis.${estado.nivel}`, lista)
  const falsos = ctx.azar.barajar(lista.filter((x) => x.c === titulo.c && x.t !== titulo.t)).slice(0, OPCIONES - 1)
  return { ...estado, titulo, opciones: ctx.azar.barajar([titulo, ...falsos]).map((x) => x.t) }
}

function enviar(estado, emojis) {
  if (!Array.isArray(emojis) || !emojis.length || emojis.length > MAXIMO || !emojis.every((e) => validos.has(e))) return estado
  return { ...estado, fase: 'adivinar', emojis: [...emojis] }
}

/** Mesa: `id` es quien lo ha dicho primero, o null si se rinden. */
function acierta(estado, id) {
  if (id === null) return puntuar(estado, [])
  return estado.ids.includes(id) && id !== estado.autor ? puntuar(estado, [id]) : estado
}

function responder(estado, de, i) {
  const { modo, ids, autor, respuestas, opciones } = estado
  if (modo !== 'sala' || !ids.includes(de) || de === autor || de in respuestas || !Number.isInteger(i) || i < 0 || i >= opciones.length) return estado
  const nuevo = { ...estado, respuestas: { ...respuestas, [de]: i } }
  return ids.every((id) => id === autor || id in nuevo.respuestas) ? contar(nuevo) : nuevo
}

const contar = (estado) => puntuar(estado, estado.ids.filter((id) => estado.opciones[estado.respuestas[id]] === estado.titulo.t))

function puntuar(estado, aciertan) {
  const puntos = { ...estado.puntos }
  for (const id of aciertan) puntos[id] += 2
  puntos[estado.autor] += Math.min(3, aciertan.length)
  return { ...estado, fase: 'resultado', aciertan, puntos }
}

const siguiente = (estado, ctx) => (estado.ronda >= estado.total ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx))
