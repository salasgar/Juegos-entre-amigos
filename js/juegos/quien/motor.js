// ¿Quién de nosotros…?: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Con voto secreto (sala, o mesa «voto secreto»): [pregunta] → voto → recuento, y al final diplomas → fin.
// La fase «pregunta» solo existe en mesa (la ven y la oyen todos antes de pasar el móvil).
// En mesa «a la de tres»: pregunta → cuenta → senalar → recuento (sin puntos, solo títulos).
import preguntas from '../../../datos/quien.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

export const CUENTA_MS = 3000

export default {
  id: 'quien',

  opcionesPorDefecto() {
    return { preguntas: 10, forma: 'tres' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    return nuevaPregunta({
      modo,
      forma: modo === 'sala' ? 'secreto' : opciones.forma === 'secreto' ? 'secreto' : 'tres',
      ids,
      // El nivel más bajo de la mesa: con un peque, solo salen las suyas.
      nivel: nivelDelGrupo(jugadores),
      peque: jugadores.some((j) => j.nivel === 1),
      total: Math.min(20, Math.max(5, Math.round(opciones.preguntas) || 10)),
      ronda: 1,
      usadas: [],
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
      titulos: Object.fromEntries(ids.map((id) => [id, []])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'pregunta/otra': return manda ? nuevaPregunta(estado, ctx) : estado
      case 'pregunta/seguir': return manda ? empezar(estado, ctx) : estado
      case 'cuenta/senalad': return ctx.ahora >= estado.plazo.fin ? { ...estado, fase: 'senalar', plazo: null } : estado
      case 'senalar/senalados': return manda ? senalados(estado, accion.ids) : estado
      case 'voto/votar': return votar(estado, accion.de, accion.id)
      case 'voto/forzar': return manda && Object.keys(estado.votos).length ? aRecuento(estado) : estado
      case 'voto/otra': return manda && estado.modo === 'sala' ? nuevaPregunta(estado, ctx) : estado
      case 'recuento/seguir': return manda ? siguiente(estado, ctx) : estado
      case 'diplomas/seguir': return manda ? { ...estado, fase: 'fin' } : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, forma, ronda, total, pregunta, peque, puntos } = estado
    const vista = { fase, forma, ronda, total, pregunta, peque, puntos }
    if (fase === 'cuenta') return { ...vista, plazo: estado.plazo }
    if (fase === 'voto') {
      return {
        ...vista,
        hanVotado: estado.ids.filter((x) => x in estado.votos), // quiénes, no a quién
        miVoto: estado.votos[id] ?? null,
      }
    }
    if (fase === 'recuento') return { ...vista, votos: estado.votos, ganadores: estado.ganadores, aciertan: estado.aciertan }
    if (fase === 'diplomas' || fase === 'fin') return { ...vista, titulos: estado.titulos }
    return vista
  },

  aQuienToca(estado) {
    if (estado.fase !== 'voto') return null
    const id = estado.ids.find((x) => !(x in estado.votos))
    return id ? { id, privado: true } : null
  },

  plazo: ({ fase, plazo }) => (fase === 'cuenta' ? { fin: plazo.fin, accion: { tipo: 'senalad' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) =>
    estado.forma === 'tres'
      ? Object.fromEntries(estado.ids.map((id) => [id, estado.titulos[id].length]))
      : estado.puntos,
  unidad: (estado) => (estado.forma === 'tres' ? ['título', 'títulos'] : ['punto', 'puntos']),
}

function nuevaPregunta(estado, ctx) {
  const posibles = preguntas.filter((p) => p.n <= estado.nivel)
  const libres = posibles.filter((p) => !estado.usadas.includes(p.t))
  const { t } = ctx.elegir(`quien.${estado.nivel}`, libres.length ? libres : posibles)
  return {
    ...estado,
    fase: estado.modo === 'sala' ? 'voto' : 'pregunta',
    pregunta: t,
    usadas: [...estado.usadas, t],
    votos: {}, // { quién vota: a quién }
    ganadores: [], // los más señalados o votados
    aciertan: [], // quienes votaron a alguno de ellos
    plazo: null,
  }
}

function empezar(estado, ctx) {
  if (estado.forma === 'secreto') return { ...estado, fase: 'voto' }
  return { ...estado, fase: 'cuenta', plazo: { fin: ctx.ahora + CUENTA_MS, total: CUENTA_MS } }
}

function votar(estado, de, a) {
  if (!estado.ids.includes(de) || !estado.ids.includes(a) || estado.votos[de] === a) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: a } }
  return estado.ids.every((id) => id in nuevo.votos) ? aRecuento(nuevo) : nuevo
}

function aRecuento(estado) {
  const cuantos = Object.fromEntries(estado.ids.map((id) => [id, 0]))
  for (const a of Object.values(estado.votos)) cuantos[a] += 1
  const maximo = Math.max(...Object.values(cuantos))
  const ganadores = maximo ? estado.ids.filter((id) => cuantos[id] === maximo) : []
  const aciertan = estado.ids.filter((id) => ganadores.includes(estado.votos[id]))
  const puntos = { ...estado.puntos }
  for (const id of aciertan) puntos[id] += 1
  return { ...conTitulo(estado, ganadores), fase: 'recuento', ganadores, aciertan, puntos }
}

function senalados(estado, ids) {
  if (!Array.isArray(ids)) return estado
  const ganadores = estado.ids.filter((id) => ids.includes(id))
  if (!ganadores.length) return estado
  return { ...conTitulo(estado, ganadores), fase: 'recuento', ganadores }
}

function conTitulo(estado, ganadores) {
  const titulos = { ...estado.titulos }
  for (const id of ganadores) titulos[id] = [...titulos[id], estado.pregunta]
  return { ...estado, titulos }
}

function siguiente(estado, ctx) {
  if (estado.ronda >= estado.total) return { ...estado, fase: 'diplomas' }
  return nuevaPregunta({ ...estado, ronda: estado.ronda + 1 }, ctx)
}
