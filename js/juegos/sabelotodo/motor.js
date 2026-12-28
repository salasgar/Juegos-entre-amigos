// Sabelotodo: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Sala:  tema (ruleta y «Me la juego», todos a la vez) → pregunta (cada uno la suya) → solucion → … → fin
// Mesa:  turno → tema → pregunta → solucion, un jugador cada vez; una ronda es una vuelta completa.
import { BANCOS, pedirPregunta, TEMAS } from '../../nucleo/preguntas.js'

export const GIRO = 3000 // lo que tarda la ruleta en caer
export const DECIDIR = 5000 // para activar «Me la juego» después
export const TIEMPO = 20_000
export const TIEMPO_PEQUE = 30_000
export const LECTURA_MAXIMA = 20_000 // por si el móvil no avisa de que ha acabado de leer
export const COMODINES = 2
export const ACIERTO = 100
export const RAPIDEZ = 50
export const RACHA = 10
export const RACHA_MAXIMA = 50
export const CASTIGO = 50

export function crearMotor(bancos = BANCOS) {
  return {
    id: 'sabelotodo',

    opcionesPorDefecto({ modo } = {}) {
      return { rondas: modo === 'mesa' ? 5 : 10 }
    },

    crear({ jugadores, opciones, modo }, ctx) {
      const ids = jugadores.map((j) => j.id)
      const cero = () => Object.fromEntries(ids.map((id) => [id, 0]))
      const estado = {
        modo,
        rondas: Math.min(15, Math.max(5, Math.trunc(opciones.rondas) || 10)),
        ids,
        niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
        puntos: cero(),
        rachas: cero(),
        comodines: Object.fromEntries(ids.map((id) => [id, COMODINES])),
        usadas: [], // enunciados que ya han salido
        tema: null,
        ronda: 1,
        turno: 0, // en mesa, a quién le toca
      }
      return nuevaTanda(estado, ctx)
    },

    aplicar(estado, accion, ctx) {
      switch (`${estado.fase}/${accion.tipo}`) {
        case 'turno/girar': return accion.de === deTurno(estado) ? girar(estado, ctx) : estado
        case 'tema/juego': return meLaJuego(estado, accion, ctx)
        case 'tema/seguir': return estado.modo === 'mesa' && accion.de === deTurno(estado) && ctx.ahora >= estado.cae ? preguntar(estado, ctx) : estado
        case 'tema/forzar': return estado.modo === 'sala' && accion.anfitrion ? preguntar(estado, ctx) : estado
        case 'tema/tiempo': return estado.modo === 'sala' && ctx.ahora >= estado.fin ? preguntar(estado, ctx) : estado
        case 'pregunta/leido': return leido(estado, accion.de, ctx)
        case 'pregunta/responder': return responder(estado, accion, ctx)
        case 'pregunta/tiempo': return caducar(estado, (id) => ctx.ahora >= estado.fines[id])
        case 'pregunta/forzar': return accion.anfitrion ? caducar(estado, () => true) : estado
        case 'solucion/seguir': return accion.anfitrion ? siguiente(estado, ctx) : estado
        default: return estado
      }
    },

    vistaDe(estado, id) {
      const { fase, ronda, rondas, modo, tema, puntos } = estado
      const vista = {
        fase, ronda, rondas, tema, puntos,
        final: ronda === rondas,
        turno: modo === 'mesa' ? deTurno(estado) : null,
        comodines: estado.comodines[id] ?? 0,
        juega: Boolean(estado.juega[id]),
      }
      if (fase === 'tema') return { ...vista, cae: estado.cae, fin: estado.fin }
      if (fase === 'pregunta') {
        const q = estado.preguntas[id]
        const respuesta = estado.respuestas[id]
        return {
          ...vista,
          // Sin la correcta ni la explicación: la vista viaja por la red.
          pregunta: q ? { p: q.p, opciones: q.opciones } : null,
          nivel: estado.niveles[id] ?? null,
          fin: estado.fines[id] ?? null,
          total: tiempoDe(estado.niveles[id]),
          leyendo: estado.niveles[id] === 1 && !estado.leidos.includes(id) && !respuesta,
          contestado: Boolean(respuesta),
          hechos: Object.keys(estado.respuestas),
        }
      }
      if (fase === 'solucion') return { ...vista, resultados: estado.resultados }
      return vista
    },

    aQuienToca(estado) {
      return estado.fase === 'fin' ? null : { id: deTurno(estado), privado: false }
    },

    plazo(estado) {
      if (estado.fase === 'tema' && estado.modo === 'sala') return { fin: estado.fin, accion: { tipo: 'tiempo' } }
      if (estado.fase !== 'pregunta') return null
      // Cada uno tiene su tiempo: el plazo es el del primero que se quede sin él.
      const fines = Object.entries(estado.fines).filter(([id]) => !estado.respuestas[id]).map(([, fin]) => fin)
      return { fin: Math.min(...fines), accion: { tipo: 'tiempo' } }
    },

    terminado: (estado) => estado.fase === 'fin',
    puntuaciones: (estado) => estado.puntos,
  }

  function siguiente(estado, ctx) {
    const turno = estado.modo === 'mesa' ? (estado.turno + 1) % estado.ids.length : 0
    const otraRonda = turno === 0
    if (otraRonda && estado.ronda >= estado.rondas) return { ...estado, fase: 'fin' }
    return nuevaTanda({ ...estado, turno, ronda: estado.ronda + (otraRonda ? 1 : 0) }, ctx)
  }

  function temaNuevo(estado, ctx) {
    const niveles = Object.values(estado.niveles)
    const valen = TEMAS.map((t) => t.id).filter((t) => niveles.every((n) => bancos[t]?.[n]?.length))
    const otros = valen.filter((t) => t !== estado.tema)
    return ctx.azar.elegir(otros.length ? otros : valen.length ? valen : Object.keys(bancos))
  }

  /** Empieza una ronda (sala) o el turno de alguien (mesa). */
  function nuevaTanda(estado, ctx) {
    const limpio = { ...estado, juega: {}, preguntas: {}, fines: {}, respuestas: {}, leidos: [], resultados: {} }
    return estado.modo === 'mesa' ? { ...limpio, fase: 'turno' } : girar(limpio, ctx)
  }

  function girar(estado, ctx) {
    const cae = ctx.ahora + GIRO
    return { ...estado, fase: 'tema', tema: temaNuevo(estado, ctx), cae, fin: cae + DECIDIR }
  }

  function preguntar(estado, ctx) {
    const quienes = estado.modo === 'mesa' ? [deTurno(estado)] : estado.ids
    const d = Math.min(3, Math.max(1, Math.ceil((estado.ronda * 3) / estado.rondas)))
    const usadas = [...estado.usadas]
    const preguntas = {}
    const fines = {}
    const comodines = { ...estado.comodines }
    for (const id of quienes) {
      const nivel = estado.niveles[id]
      const q = pedirPregunta({ nivel, tema: estado.tema, d, ctx, evitar: usadas, bancos })
      usadas.push(q.p)
      preguntas[id] = { p: q.p, opciones: q.opciones, correcta: q.correcta, e: q.e }
      // El tiempo de los peques empieza al acabar la lectura; hasta entonces, un tope de seguridad.
      fines[id] = ctx.ahora + tiempoDe(nivel) + (nivel === 1 ? LECTURA_MAXIMA : 0)
      if (estado.juega[id]) comodines[id] -= 1
    }
    return { ...estado, fase: 'pregunta', preguntas, fines, usadas, comodines, respuestas: {}, leidos: [] }
  }
}

export default crearMotor()

export const tiempoDe = (nivel) => (nivel === 1 ? TIEMPO_PEQUE : TIEMPO)

const deTurno = (estado) => estado.ids[estado.turno]

function meLaJuego(estado, accion, ctx) {
  const id = accion.de
  if (!estado.ids.includes(id) || (estado.modo === 'mesa' && id !== deTurno(estado))) return estado
  // Se decide cuando la ruleta ya ha caído. En la final no hay: ya vale todo doble.
  if (ctx.ahora < estado.cae || estado.ronda === estado.rondas || estado.comodines[id] <= 0) return estado
  const si = accion.si === true
  if (si === Boolean(estado.juega[id])) return estado
  const juega = { ...estado.juega }
  if (si) juega[id] = true
  else delete juega[id]
  return { ...estado, juega }
}

function leido(estado, id, ctx) {
  if (!estado.preguntas[id] || estado.niveles[id] !== 1 || estado.leidos.includes(id) || estado.respuestas[id]) return estado
  const fin = Math.min(estado.fines[id], ctx.ahora + TIEMPO_PEQUE)
  return { ...estado, leidos: [...estado.leidos, id], fines: { ...estado.fines, [id]: fin } }
}

function responder(estado, { de, opcion }, ctx) {
  const q = estado.preguntas[de]
  if (!q || estado.respuestas[de] || !Number.isInteger(opcion) || opcion < 0 || opcion >= q.opciones.length) return estado
  if (ctx.ahora >= estado.fines[de]) return estado
  const sobra = Math.min(1, Math.max(0, (estado.fines[de] - ctx.ahora) / tiempoDe(estado.niveles[de])))
  return cerrarSiEstanTodos({ ...estado, respuestas: { ...estado.respuestas, [de]: { opcion, sobra } } })
}

/** Deja sin respuesta a los pendientes que cumplan `cuales`. */
function caducar(estado, cuales) {
  const fuera = Object.keys(estado.preguntas).filter((id) => !estado.respuestas[id] && cuales(id))
  if (!fuera.length) return estado
  const respuestas = { ...estado.respuestas }
  for (const id of fuera) respuestas[id] = { opcion: null, sobra: 0 }
  return cerrarSiEstanTodos({ ...estado, respuestas })
}

function cerrarSiEstanTodos(estado) {
  if (Object.keys(estado.preguntas).some((id) => !estado.respuestas[id])) return estado
  const final = estado.ronda === estado.rondas
  const puntos = { ...estado.puntos }
  const rachas = { ...estado.rachas }
  const resultados = {}
  for (const [id, q] of Object.entries(estado.preguntas)) {
    const { opcion, sobra } = estado.respuestas[id]
    const acierto = opcion === q.correcta
    const juega = Boolean(estado.juega[id])
    let ganados = 0
    if (acierto) {
      ganados = ACIERTO + Math.round(RAPIDEZ * sobra) + Math.min(RACHA_MAXIMA, RACHA * rachas[id])
      if (juega || final) ganados *= 2
    } else if (juega) {
      ganados = 0 - Math.min(CASTIGO, puntos[id]) // «0 -»: sin puntos queda en 0 y no en -0
    }
    puntos[id] += ganados
    rachas[id] = acierto ? rachas[id] + 1 : 0
    resultados[id] = {
      p: q.p, opciones: q.opciones, correcta: q.correcta, e: q.e, elegida: opcion, acierto, juega,
      puntos: ganados, racha: rachas[id], nivel: estado.niveles[id],
    }
  }
  return { ...estado, fase: 'solucion', puntos, rachas, resultados }
}
