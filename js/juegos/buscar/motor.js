// ¡A buscar!: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: listos → buscando (con tiempo) → recuento → listos… → fin
import cosas from '../../../datos/buscar.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'

/** Puntos por orden de llegada: 3, 2 y, los demás que lleguen a tiempo, 1. */
export const puntosDe = (puesto) => [3, 2][puesto] ?? 1

export default {
  id: 'buscar',

  opcionesPorDefecto({ jugadores }) {
    return { rondas: 6, segundos: jugadores.some((j) => j.nivel === 1) ? 90 : 60, sitio: 'casa' }
  },

  crear({ jugadores, opciones, modo }) {
    const ids = jugadores.map((j) => j.id)
    return {
      modo,
      ids,
      nivel: Math.min(3, nivelDelGrupo(jugadores)),
      sitio: opciones.sitio === 'parque' ? 'parque' : 'casa',
      segundos: Math.min(180, Math.max(30, Number(opciones.segundos) || 60)),
      total: Math.min(15, Math.max(1, Math.round(opciones.rondas) || 6)),
      ronda: 1,
      fase: 'listos',
      cosa: null,
      llegadas: [], // ids, por orden
      plazo: null,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'listos/ya': return buscar(estado, ctx)
      case 'buscando/otra': return estado.llegadas.length ? estado : buscar(estado, ctx)
      case 'buscando/llega': return llegar(estado, accion.id)
      case 'buscando/tiempo': return ctx.ahora >= estado.plazo.fin ? contar(estado) : estado
      case 'buscando/parar': return contar(estado)
      case 'recuento/seguir': return siguiente(estado)
      default: return estado
    }
  },

  // Todo se juega en la pantalla común: no hay secretos.
  vistaDe({ fase, ronda, total, nivel, cosa, llegadas, plazo, puntos }) {
    return { fase, ronda, total, peque: nivel === 1, cosa, llegadas, plazo, puntos }
  },

  aQuienToca: () => null,
  plazo: ({ fase, plazo }) => (fase === 'buscando' ? { fin: plazo.fin, accion: { tipo: 'tiempo' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function buscar(estado, ctx) {
  const { sitio, nivel, segundos } = estado
  const cosa = ctx.elegir(`buscar.${sitio}.${nivel}`, cosas[sitio][nivel])
  return { ...estado, fase: 'buscando', cosa, llegadas: [], plazo: { fin: ctx.ahora + segundos * 1000, total: segundos * 1000 } }
}

/** Tocar a quien llega lo apunta; tocarlo otra vez lo borra (no valía, o ha sido sin querer). */
function llegar(estado, id) {
  if (!estado.ids.includes(id)) return estado
  const { llegadas } = estado
  const nuevas = llegadas.includes(id) ? llegadas.filter((x) => x !== id) : [...llegadas, id]
  return { ...estado, llegadas: nuevas }
}

function contar(estado) {
  const puntos = { ...estado.puntos }
  for (const [puesto, id] of estado.llegadas.entries()) puntos[id] += puntosDe(puesto)
  return { ...estado, fase: 'recuento', plazo: null, puntos }
}

function siguiente(estado) {
  if (estado.ronda >= estado.total) return { ...estado, fase: 'fin' }
  return { ...estado, fase: 'listos', ronda: estado.ronda + 1, cosa: null, llegadas: [] }
}
