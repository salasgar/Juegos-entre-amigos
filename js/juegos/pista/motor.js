// Pista única: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: escribir (todos menos quien adivina) → adivinar (se ven las pistas que quedan) → veredicto (se ve la
// palabra y se dice si ha acertado) → resultado → … → fin. En sala, «escribir» es simultánea.
import palabras from '../../../datos/pista.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'
import { normalizar } from '../../nucleo/texto.js'

export const MAXIMO = 20

/** «Árboles» y «árbol» son la misma pista: sin tildes, sin mayúsculas y sin plural ni género al final. */
export function raiz(texto) {
  const t = normalizar(texto).replace(/ /g, '')
  if (t.length < 4) return t
  const singular = t.replace(/(?<=[^aeiou])es$/, '').replace(/s$/, '')
  return singular.length > 3 ? singular.replace(/[aeo]$/, '') : singular
}

/** Por qué no vale esa pista para esa palabra, o '' si vale. */
export function motivoNoVale(pista, palabra) {
  if (typeof pista !== 'string' || !normalizar(pista)) return 'vacia'
  if (/\s/.test(pista.trim()) || pista.trim().length > MAXIMO) return 'larga'
  const [a, b] = [raiz(pista), raiz(palabra)]
  if (a === b || (a.length > 3 && b.startsWith(a)) || (b.length > 3 && a.includes(b))) return 'familia'
  return ''
}

export default {
  id: 'pista',

  opcionesPorDefecto({ jugadores }) {
    return { vueltas: jugadores.length <= 4 ? 2 : 1 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const vueltas = Math.min(3, Math.max(1, Math.round(opciones.vueltas) || 1))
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
      case 'escribir/escribir': return escribir(estado, accion.de, accion.texto)
      case 'escribir/forzar': return manda ? aAdivinar(estado) : estado
      case 'adivinar/ver': return manda ? { ...estado, fase: 'veredicto' } : estado
      case 'veredicto/veredicto': return manda && typeof accion.acierta === 'boolean' ? resolver(estado, accion.acierta) : estado
      case 'resultado/seguir': return manda ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, total, adivina, palabra, pistas, borradas, puntos } = estado
    const vista = { fase, ronda, total, adivina, puntos }
    if (fase === 'escribir') {
      const escribe = estado.ids.includes(id) && id !== adivina
      return { ...vista, palabra: escribe ? palabra : null, listos: estado.ids.filter((x) => x in pistas), mia: pistas[id] ?? null }
    }
    const quedan = estado.ids.filter((x) => x in pistas && !borradas.includes(x)).map((de) => ({ de, texto: pistas[de] }))
    // Quien adivina no puede saber qué se ha borrado, solo cuántas; los demás ya se enterarán.
    if (fase === 'adivinar') return { ...vista, quedan, borradas: borradas.length }
    return {
      ...vista, palabra, quedan, borradas: borradas.length, tachadas: borradas.map((de) => ({ de, texto: pistas[de] })),
      acierta: fase === 'resultado' ? estado.acierta : null,
    }
  },

  aQuienToca(estado) {
    const id = estado.fase === 'escribir' && estado.ids.find((x) => x !== estado.adivina && !(x in estado.pistas))
    return id ? { id, privado: true } : null
  },

  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

function nuevaRonda(estado, ctx) {
  return {
    ...estado,
    fase: 'escribir',
    ronda: estado.ronda + 1,
    adivina: estado.ids[estado.ronda % estado.ids.length],
    palabra: ctx.elegir(`pista.${estado.nivel}`, palabras[estado.nivel]),
    pistas: {}, // { id: texto }
    borradas: [], // ids de las repetidas
    acierta: null,
  }
}

function escribir(estado, de, texto) {
  if (!estado.ids.includes(de) || de === estado.adivina || de in estado.pistas || motivoNoVale(texto, estado.palabra)) return estado
  const nuevo = { ...estado, pistas: { ...estado.pistas, [de]: texto.trim() } }
  return estado.ids.every((id) => id === estado.adivina || id in nuevo.pistas) ? aAdivinar(nuevo) : nuevo
}

function aAdivinar(estado) {
  const autores = estado.ids.filter((id) => id in estado.pistas)
  const raices = autores.map((id) => raiz(estado.pistas[id]))
  const borradas = autores.filter((_, i) => raices.indexOf(raices[i]) !== raices.lastIndexOf(raices[i]))
  return { ...estado, fase: 'adivinar', borradas }
}

function resolver(estado, acierta) {
  const puntos = { ...estado.puntos }
  if (acierta) {
    puntos[estado.adivina] += 2
    for (const id of Object.keys(estado.pistas)) if (!estado.borradas.includes(id)) puntos[id] += 1
  }
  return { ...estado, fase: 'resultado', acierta, puntos }
}

const siguiente = (estado, ctx) => (estado.ronda >= estado.total ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx))
