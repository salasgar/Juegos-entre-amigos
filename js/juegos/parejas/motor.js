// Parejas: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: turno (se levantan dos cartas) → si no son iguales, ver (un momento, y se tapan) → turno del siguiente… → final → fin
import temas from '../../../datos/parejas.js'

export const VER_MS = 1800
export const TAMANOS = [6, 8, 10, 12, 15] // parejas

export default {
  id: 'parejas',

  opcionesPorDefecto({ jugadores }) {
    return { parejas: jugadores.some((j) => j.nivel === 1) ? 8 : 10, tema: 'animales' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const cuantas = TAMANOS.includes(opciones.parejas) ? opciones.parejas : 10
    const dibujos = ctx.azar.barajar(temas[opciones.tema] ?? temas.animales).slice(0, cuantas)
    return {
      modo,
      ids,
      fase: 'turno',
      turno: ctx.azar.entero(ids.length),
      cartas: ctx.azar.barajar([...dibujos, ...dibujos]),
      de: Array(cuantas * 2).fill(null), // de quién es ya cada carta
      abiertas: [], // las levantadas en este turno
      intentos: 0,
      plazo: null,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'turno/levantar': return levantar(estado, accion.i, ctx)
      case 'ver/tapar': return ctx.ahora >= estado.plazo.fin ? tapar(estado) : estado
      case 'final/seguir': return { ...estado, fase: 'fin' }
      default: return estado
    }
  },

  // Lo que hay debajo de una carta tapada no sale nunca en la vista.
  vistaDe(estado) {
    const { fase, ids, turno, cartas, de, abiertas, intentos, puntos } = estado
    return {
      fase,
      quien: ids[turno],
      cartas: cartas.map((dibujo, i) => ({ dibujo: de[i] || abiertas.includes(i) ? dibujo : null, de: de[i] })),
      abiertas,
      intentos,
      puntos,
    }
  },

  aQuienToca: () => null,
  plazo: ({ fase, plazo }) => (fase === 'ver' ? { fin: plazo.fin, accion: { tipo: 'tapar' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
  unidad: () => ['pareja', 'parejas'],
}

function levantar(estado, i, ctx) {
  const { cartas, de, abiertas, ids, turno } = estado
  if (!Number.isInteger(i) || i < 0 || i >= cartas.length || de[i] || abiertas.includes(i)) return estado
  if (!abiertas.length) return { ...estado, abiertas: [i] }
  const [otra] = abiertas
  const intentos = estado.intentos + 1
  if (cartas[otra] !== cartas[i]) {
    return { ...estado, intentos, fase: 'ver', abiertas: [otra, i], plazo: { fin: ctx.ahora + VER_MS, total: VER_MS } }
  }
  const quien = ids[turno]
  const deQuien = de.map((d, k) => (k === i || k === otra ? quien : d))
  return {
    ...estado,
    intentos,
    abiertas: [],
    de: deQuien,
    puntos: { ...estado.puntos, [quien]: estado.puntos[quien] + 1 },
    fase: deQuien.every(Boolean) ? 'final' : 'turno',
  }
}

const tapar = (estado) => ({
  ...estado, fase: 'turno', abiertas: [], plazo: null, turno: (estado.turno + 1) % estado.ids.length,
})
