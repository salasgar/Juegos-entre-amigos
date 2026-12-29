// A ojo: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: pregunta (se lee) → si es de contar, mirar (unos segundos) → responder → resultado → pregunta… → fin
// En sala, «responder» es simultánea y las preguntas de datos se saltan la fase «pregunta».
import preguntas, { DIBUJOS } from '../../../datos/ojo.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

/** Cuántos dibujos salen, de cuántos a cuántos, y cuánto rato se ven. */
const NUBES = {
  1: { de: 4, a: 20, ms: 6000 },
  2: { de: 12, a: 40, ms: 5000 },
  3: { de: 20, a: 60, ms: 4000 },
  4: { de: 25, a: 80, ms: 4000 },
}
const TOPE = 9_999_999

export default {
  id: 'ojo',

  opcionesPorDefecto({ jugadores, modo }) {
    return { preguntas: modo === 'mesa' && jugadores.length > 6 ? 5 : 8, tipo: 'mezcla' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const nivel = nivelDelGrupo(jugadores)
    return nuevaPregunta({
      modo,
      ids,
      nivel,
      tipo: nivel === 1 ? 'contar' : ['mezcla', 'contar', 'datos'].includes(opciones.tipo) ? opciones.tipo : 'mezcla',
      total: Math.min(20, Math.max(3, Math.round(opciones.preguntas) || 8)),
      ronda: 0,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'pregunta/seguir': return manda ? empezar(estado, ctx) : estado
      case 'mirar/tapar': return ctx.ahora >= estado.plazo.fin ? { ...estado, fase: 'responder', plazo: null } : estado
      case 'responder/responder': return responder(estado, accion.de, accion.n)
      case 'responder/forzar': return manda ? aResultado(estado) : estado
      case 'resultado/seguir': return manda ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, total, pregunta, respuestas, puntos } = estado
    const { nube, p, u, tope } = pregunta
    const vista = {
      fase, ronda, total, puntos, p, u, tope, peque: estado.nivel === 1,
      dibujo: nube?.dibujo ?? null,
      segundos: nube ? nube.ms / 1000 : null,
    }
    if (fase === 'mirar') return { ...vista, nube: nube.sitios, plazo: estado.plazo }
    if (fase === 'responder') return { ...vista, listos: estado.ids.filter((x) => x in respuestas), mia: respuestas[id] ?? null }
    if (fase === 'resultado') return { ...vista, nube: nube?.sitios ?? null, r: pregunta.r, e: pregunta.e, respuestas, ganan: estado.ganan }
    return vista
  },

  aQuienToca(estado) {
    const id = estado.fase === 'responder' && estado.ids.find((x) => !(x in estado.respuestas))
    return id ? { id, privado: true } : null
  },

  plazo: ({ fase, plazo }) => (fase === 'mirar' ? { fin: plazo.fin, accion: { tipo: 'tapar' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function nuevaPregunta(estado, ctx) {
  const ronda = estado.ronda + 1
  // En la mezcla, una de cada tres es de contar, y se empieza por una de ellas.
  const contar = estado.tipo === 'contar' || (estado.tipo === 'mezcla' && ronda % 3 === 1)
  const pregunta = contar ? montonDeDibujos(estado.nivel, ctx) : { ...ctx.elegir(`ojo.${estado.nivel}`, preguntas[estado.nivel]), nube: null, tope: null }
  return {
    ...estado,
    ronda,
    pregunta,
    respuestas: {},
    ganan: {},
    plazo: null,
    fase: estado.modo === 'sala' && !contar ? 'responder' : 'pregunta',
  }
}

function montonDeDibujos(nivel, ctx) {
  const { de, a, ms } = NUBES[nivel]
  const r = de + ctx.azar.entero(a - de + 1)
  const dibujo = ctx.elegir('ojo.dibujos', DIBUJOS)
  // Una rejilla con más huecos que dibujos, y cada uno un poco movido: revueltos, pero sin taparse.
  const lado = Math.ceil(Math.sqrt(r * 1.25))
  const huecos = ctx.azar.barajar(Array.from({ length: lado * lado }, (_, i) => i)).slice(0, r)
  const mover = () => (ctx.azar.entero(41) - 20) / 100
  const sitios = {
    lado,
    puntos: huecos.map((i) => [i % lado, Math.floor(i / lado)].map((c) => Math.round(((c + 0.5 + mover()) / lado) * 1000) / 10)),
  }
  return { p: '¿Cuántos hay?', r, u: '', e: '', tope: nivel === 1 ? a : null, nube: { dibujo, ms, sitios } }
}

function empezar(estado, ctx) {
  const { nube } = estado.pregunta
  return nube ? { ...estado, fase: 'mirar', plazo: { fin: ctx.ahora + nube.ms, total: nube.ms } } : { ...estado, fase: 'responder' }
}

function responder(estado, de, n) {
  if (!estado.ids.includes(de) || de in estado.respuestas || !Number.isInteger(n) || n < 0 || n > TOPE) return estado
  const nuevo = { ...estado, respuestas: { ...estado.respuestas, [de]: n } }
  return estado.ids.every((id) => id in nuevo.respuestas) ? aResultado(nuevo) : nuevo
}

function aResultado(estado) {
  const { r } = estado.pregunta
  const distancias = Object.entries(estado.respuestas).map(([id, n]) => [id, Math.abs(n - r)])
  const menor = Math.min(...distancias.map(([, d]) => d))
  const ganan = Object.fromEntries(distancias.filter(([, d]) => d === menor).map(([id, d]) => [id, d === 0 ? 3 : 2]))
  const puntos = { ...estado.puntos }
  for (const [id, n] of Object.entries(ganan)) puntos[id] += n
  return { ...estado, fase: 'resultado', ganan, puntos }
}

const siguiente = (estado, ctx) => (estado.ronda >= estado.total ? { ...estado, fase: 'fin' } : nuevaPregunta(estado, ctx))
