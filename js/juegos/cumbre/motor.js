// La Cumbre: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: montana → [lectura] → pregunta ⇄ grupo → respuesta → montana → … → montana (acabada) → fin.
// Cada turno es de un solo jugador (`quien`), que responde una pregunta de su nivel. «lectura» solo la tiene el nivel 1.
import { pedirPregunta } from '../../nucleo/preguntas.js'

export const VUELTAS_MAXIMAS = 14
export const TIEMPO = { peque: 45_000, resto: 30_000 }
export const TIEMPO_GRUPO = 15_000
const TIEMPO_LECTURA = 30_000 // por si la voz no avisa de que ha acabado

/** Las alturas de los dos campamentos. */
export const campamentosDe = (alturas) => (alturas === 7 ? [2, 4] : [3, 6])

/** Dificultad (1-3) de la pregunta que hace subir desde esa altura: un tercio de la montaña cada una. */
export const dificultad = (altura, alturas) => {
  const [primero, segundo] = campamentosDe(alturas)
  return altura < primero ? 1 : altura < segundo ? 2 : 3
}

/** A dónde cae quien falla en esa altura: al último campamento que alcanzó, o a la base. */
export const caida = (altura, alturas) => campamentosDe(alturas).filter((c) => c <= altura).at(-1) ?? 0

/** `bancos` solo se cambia en las pruebas. */
export function crearMotor(bancos) {
  const preguntar = (estado, ctx, d) => pedirPregunta({
    nivel: estado.niveles[quienDe(estado)], d, ctx, evitar: estado.usadas, bancos,
  })

  /** Pone una pregunta nueva delante de quien juega: los peques la oyen primero; los demás, con el tiempo ya en marcha. */
  function ponerPregunta(estado, ctx, d) {
    const q = preguntar(estado, ctx, d)
    const base = { ...estado, pregunta: q, usadas: [...estado.usadas, q.p], ocultas: [], porcentajes: null, votos: {}, elegida: null }
    if (estado.niveles[quienDe(estado)] === 1) {
      return { ...base, fase: 'lectura', plazo: { fin: ctx.ahora + TIEMPO_LECTURA, total: TIEMPO_LECTURA } }
    }
    return correr(base, ctx)
  }

  function usarComodin(estado, cual, ctx) {
    const id = quienDe(estado)
    if (!estado.comodines[id][cual]) return estado
    // En sala, sin nadie más no hay a quién preguntar.
    if (cual === 'grupo' && estado.modo === 'sala' && estado.ids.length < 2) return estado
    const gastado = { ...estado, comodines: { ...estado.comodines, [id]: { ...estado.comodines[id], [cual]: false } } }
    if (cual === 'mitad') {
      const falsas = estado.pregunta.opciones.map((_, i) => i).filter((i) => i !== estado.pregunta.correcta && !estado.ocultas.includes(i))
      const ocultas = [...estado.ocultas, ...ctx.azar.barajar(falsas).slice(0, 2)].sort((a, b) => a - b)
      return { ...gastado, ocultas } // si ya opinó el grupo, sus porcentajes siguen (la vista no pinta los de las quitadas)
    }
    if (cual === 'cambio') return ponerPregunta(gastado, ctx, estado.pregunta.d)
    // El grupo: el tiempo de la pregunta se para mientras opinan los demás.
    const restante = Math.max(0, estado.plazo.fin - ctx.ahora)
    const enGrupo = { ...gastado, fase: 'grupo', restante, total: estado.plazo.total, votos: {} }
    return { ...enGrupo, plazo: estado.modo === 'sala' ? { fin: ctx.ahora + TIEMPO_GRUPO, total: TIEMPO_GRUPO } : null }
  }

  return {
    id: 'cumbre',

    opcionesPorDefecto({ jugadores }) {
      return { alturas: jugadores.length > 5 ? 7 : 10, vueltas: jugadores.length > 5 ? 10 : VUELTAS_MAXIMAS }
    },

    crear({ jugadores, opciones, modo }) {
      const ids = jugadores.map((j) => j.id)
      const porId = (valor) => Object.fromEntries(ids.map((id) => [id, valor()]))
      return {
        modo,
        alturas: opciones.alturas === 7 ? 7 : 10,
        vueltas: Math.min(VUELTAS_MAXIMAS, Math.max(5, Math.trunc(opciones.vueltas) || VUELTAS_MAXIMAS)),
        ids,
        niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
        altura: porId(() => 0),
        cuerdas: porId(() => 2),
        comodines: porId(() => ({ mitad: true, grupo: true, cambio: true })),
        vuelta: 1,
        turno: 0,
        fase: 'montana',
        acabada: false,
        pregunta: null,
        usadas: [],
        ocultas: [],
        porcentajes: null,
        votos: {},
        elegida: null,
        ultima: null, // lo que pasó en la última pregunta
        plazo: null,
      }
    },

    aplicar(estado, accion, ctx) {
      const quien = quienDe(estado)
      const suya = accion.de === quien
      switch (`${estado.fase}/${accion.tipo}`) {
        case 'montana/empezar':
          if (estado.acabada || !(suya || accion.anfitrion)) return estado
          return ponerPregunta(estado, ctx, dificultad(estado.altura[quien], estado.alturas))
        case 'montana/clasificacion':
          return estado.acabada && accion.anfitrion ? { ...estado, fase: 'fin' } : estado
        case 'montana/forzar':
          return !estado.acabada && accion.anfitrion ? siguienteTurno(estado) : estado
        case 'lectura/leido':
          if (!(suya || accion.anfitrion || (accion.de === null && ctx.ahora >= estado.plazo.fin))) return estado
          return correr(estado, ctx)
        case 'lectura/forzar':
        case 'pregunta/forzar':
          return accion.anfitrion ? siguienteTurno(estado) : estado
        case 'pregunta/responder':
          return suya ? responder(estado, accion.i) : estado
        case 'pregunta/tiempo':
          return ctx.ahora >= estado.plazo.fin ? resolver(estado, null) : estado
        case 'pregunta/comodin':
          return suya && ['mitad', 'grupo', 'cambio'].includes(accion.cual) ? usarComodin(estado, accion.cual, ctx) : estado
        case 'grupo/votar':
          return votar(estado, accion.de, accion.i, ctx)
        case 'grupo/tiempo':
          return estado.plazo && ctx.ahora >= estado.plazo.fin ? volverDelGrupo(estado, ctx) : estado
        case 'grupo/forzar':
          return accion.anfitrion ? volverDelGrupo(estado, ctx) : estado
        case 'grupo/seguir': // en mesa: ya han dicho la suya en voz alta
          return estado.modo === 'mesa' && (suya || accion.anfitrion) ? volverDelGrupo(estado, ctx) : estado
        case 'respuesta/seguir':
          return accion.anfitrion ? siguienteTurno(estado) : estado
        default:
          return estado
      }
    },

    vistaDe(estado, id) {
      const { fase, alturas, vuelta, altura, cuerdas, comodines, acabada } = estado
      const vista = {
        fase,
        alturas,
        campamentos: campamentosDe(alturas),
        vuelta,
        quien: quienDe(estado),
        acabada,
        altura,
        cuerdas,
        comodines,
      }
      if (fase === 'montana' || fase === 'fin') return { ...vista, ultima: estado.ultima }
      const { p, opciones, tema, nivel, d, correcta, e } = estado.pregunta
      const conPregunta = { ...vista, pregunta: { p, opciones, tema, nivel, d }, ocultas: estado.ocultas, plazo: estado.plazo }
      if (fase === 'respuesta') return { ...conPregunta, ultima: estado.ultima, correcta, e, elegida: estado.elegida }
      if (fase === 'grupo') {
        return { ...conPregunta, hanVotado: estado.ids.filter((x) => x in estado.votos), miVoto: estado.votos[id] ?? null }
      }
      return { ...conPregunta, porcentajes: estado.porcentajes }
    },

    // En mesa el móvil lo tiene quien responde; los demás miran. La montaña es la pantalla común.
    aQuienToca(estado) {
      return ['lectura', 'pregunta', 'grupo', 'respuesta'].includes(estado.fase) ? { id: quienDe(estado), privado: false } : null
    },

    plazo({ fase, plazo }) {
      if (!plazo) return null
      if (fase === 'lectura') return { fin: plazo.fin, accion: { tipo: 'leido' } }
      return fase === 'pregunta' || fase === 'grupo' ? { fin: plazo.fin, accion: { tipo: 'tiempo' } } : null
    },

    terminado: (estado) => estado.fase === 'fin',

    puntuaciones({ ids, altura, cuerdas, comodines }) {
      return Object.fromEntries(ids.map((id) => [
        id, 10 * altura[id] + 3 * cuerdas[id] + Object.values(comodines[id]).filter(Boolean).length,
      ]))
    },
  }
}

export default crearMotor()

const quienDe = ({ ids, turno }) => ids[turno]

/** Arranca el tiempo de la pregunta (al ponerla o al acabar de leerla). */
function correr(estado, ctx) {
  const total = estado.niveles[quienDe(estado)] === 1 ? TIEMPO.peque : TIEMPO.resto
  return { ...estado, fase: 'pregunta', plazo: { fin: ctx.ahora + total, total } }
}

function responder(estado, i) {
  if (!Number.isInteger(i) || i < 0 || i >= estado.pregunta.opciones.length || estado.ocultas.includes(i)) return estado
  return resolver(estado, i)
}

/** `elegida` null = se ha acabado el tiempo. */
function resolver(estado, elegida) {
  const id = quienDe(estado)
  const antes = estado.altura[id]
  const acierta = elegida === estado.pregunta.correcta
  const ahora = acierta ? antes + 1 : caida(antes, estado.alturas)
  const cuerdas = acierta ? estado.cuerdas : { ...estado.cuerdas, [id]: estado.cuerdas[id] - 1 }
  return {
    ...estado,
    fase: 'respuesta',
    elegida,
    plazo: null,
    altura: { ...estado.altura, [id]: ahora },
    cuerdas,
    ultima: {
      id,
      como: acierta ? 'acierto' : elegida === null ? 'tiempo' : 'fallo',
      antes,
      ahora,
    },
  }
}

function votar(estado, de, i, ctx) {
  const quien = quienDe(estado)
  if (estado.modo !== 'sala' || de === quien || !estado.ids.includes(de)) return estado
  if (!Number.isInteger(i) || i < 0 || i >= estado.pregunta.opciones.length || estado.ocultas.includes(i)) return estado
  if (estado.votos[de] === i) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: i } }
  return estado.ids.every((x) => x === quien || x in nuevo.votos) ? volverDelGrupo(nuevo, ctx) : nuevo
}

/** Se reanuda el tiempo de la pregunta, con los porcentajes de lo que haya votado el grupo (en sala). */
function volverDelGrupo(estado, ctx) {
  const votos = Object.values(estado.votos)
  // Sin ningún voto (cerrado por el anfitrión o por tiempo) no hay porcentajes que enseñar.
  const porcentajes = estado.modo === 'sala' && votos.length
    ? estado.pregunta.opciones.map((_, i) => Math.round((100 * votos.filter((v) => v === i).length) / votos.length))
    : null
  return {
    ...estado,
    fase: 'pregunta',
    porcentajes,
    votos: {},
    plazo: { fin: ctx.ahora + estado.restante, total: estado.total },
  }
}

/** Pasa al siguiente que aún pueda subir; si no queda nadie o se acaban las vueltas, la montaña se cierra. */
function siguienteTurno(estado) {
  const { ids, altura, cuerdas, alturas } = estado
  const puede = (id) => cuerdas[id] > 0 && altura[id] < alturas
  const limpio = { ...estado, fase: 'montana', plazo: null, pregunta: null, ocultas: [], porcentajes: null, votos: {}, elegida: null }
  let { turno, vuelta } = estado
  for (let i = 0; i < ids.length; i++) {
    turno = (turno + 1) % ids.length
    if (turno === 0) vuelta += 1
    if (vuelta > estado.vueltas) break
    if (puede(ids[turno])) return { ...limpio, turno, vuelta }
  }
  return { ...limpio, acabada: true }
}
