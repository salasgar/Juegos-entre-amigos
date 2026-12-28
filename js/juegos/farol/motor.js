// El Farol: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: escribir → votar → revelar (carta a carta); al acabar la última ronda, fin.
// En sala, «escribir» y «votar» son simultáneas y tienen tiempo; en mesa, el móvil pasa de uno a otro con cortina.
import banco from '../../../datos/farol.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'
import { normalizar } from '../../nucleo/texto.js'

export const MS_ESCRIBIR = 60_000
export const MS_VOTAR = 40_000
export const MAXIMO = 80
const MINIMO_OPCIONES = 4

export default {
  id: 'farol',

  opcionesPorDefecto({ jugadores = [] } = {}) {
    return { rondas: jugadores.length >= 8 ? 4 : 6, nivel: 'grupo' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    return nuevaRonda({
      modo,
      opciones,
      ids: jugadores.map((j) => j.id),
      // Los peques juegan en pareja con un mayor: no bajan el nivel. No hay contenido de nivel 1.
      nivel: opciones.nivel === 'grupo' ? Math.max(2, nivelDelGrupo(jugadores, { desde: 2 })) : opciones.nivel,
      ronda: 0,
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'escribir/escribir': return escribir(estado, accion.de, accion.texto, ctx)
      case 'escribir/pasar': return guardarFarol(estado, accion.de, '', ctx)
      case 'escribir/forzar': return accion.anfitrion ? aVotar(estado, ctx) : estado
      case 'escribir/tiempo': return estado.plazo && ctx.ahora >= estado.plazo.fin ? aVotar(estado, ctx) : estado
      case 'votar/votar': return votar(estado, accion.de, accion.n)
      case 'votar/forzar': return accion.anfitrion ? aRevelar(estado) : estado
      case 'votar/tiempo': return estado.plazo && ctx.ahora >= estado.plazo.fin ? aRevelar(estado) : estado
      case 'revelar/seguir': return accion.anfitrion ? seguir(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, ids, puntos, dato } = estado
    const vista = { fase, ronda, rondas: estado.opciones.rondas, tipo: dato.tipo, p: dato.p, puntos }
    const soy = ids.includes(id)
    if (fase === 'escribir') {
      return {
        ...vista,
        plazo: estado.plazo,
        listos: ids.filter((x) => x in estado.faroles), // quiénes, no qué
        yaSupo: soy && estado.sabios.includes(id), // solo a quien escribió la verdad
      }
    }
    if (fase === 'votar') {
      return {
        ...vista,
        plazo: estado.plazo,
        // El propio farol no sale. Ni rastro de autores ni de cuál es la buena.
        lista: estado.lista.map((o, n) => ({ n, texto: o.texto, propia: soy && o.autores.includes(id) }))
          .filter((o) => !o.propia).map(({ n, texto }) => ({ n, texto })),
        hanVotado: ids.filter((x) => x in estado.votos),
        miVoto: estado.votos[id] ?? null,
      }
    }
    if (fase === 'revelar') {
      // Solo la carta destapada: las siguientes no viajan.
      const n = estado.orden[estado.paso]
      const { texto, autores, verdad } = estado.lista[n]
      const carta = { texto, autores, verdad, votantes: ids.filter((x) => estado.votos[x] === n) }
      return {
        ...vista,
        paso: estado.paso,
        pasos: estado.orden.length,
        carta,
        ...(verdad ? { sabios: estado.sabios, ganan: ganancias(estado) } : {}),
      }
    }
    return vista
  },

  aQuienToca(estado) {
    const { fase, ids, faroles, votos } = estado
    const id = fase === 'escribir' ? ids.find((x) => !(x in faroles)) : fase === 'votar' ? ids.find((x) => !(x in votos)) : null
    return id ? { id, privado: true } : null
  },

  plazo: ({ fase, plazo }) => ((fase === 'escribir' || fase === 'votar') && plazo ? { fin: plazo.fin, accion: { tipo: 'tiempo' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

/** Sin espacios de sobra ni punto final y con mayúscula: así la verdad no se distingue de los faroles por la forma. */
export function presentar(s) {
  const t = String(s).replace(/\s+/g, ' ').trim().replace(/[\s.,;:]+$/, '')
  return t.charAt(0).toLocaleUpperCase('es') + t.slice(1)
}

/** Para comparar: sin tildes ni mayúsculas, y sin el artículo de delante («La cabeza» es «cabeza»). */
export const clave = (s) => normalizar(s).replace(/^(el|la|los|las|un|una|unos|unas) (?=.)/, '')

const conTiempo = (estado, ms, ctx) => (estado.modo === 'sala' ? { fin: ctx.ahora + ms, total: ms } : null)

function nuevaRonda(estado, ctx) {
  const dato = ctx.elegir(`farol.${estado.nivel}`, banco[estado.nivel])
  return {
    ...estado,
    fase: 'escribir',
    ronda: estado.ronda + 1,
    dato: { tipo: dato.tipo, p: dato.p, r: dato.r, f: [...dato.f] },
    faroles: {}, // { id: texto; '' si pasa }
    sabios: [], // quiénes han escrito la verdad
    lista: [], // [{ texto, autores, verdad }]
    votos: {}, // { id: índice de la lista }
    orden: [],
    paso: 0,
    plazo: conTiempo(estado, MS_ESCRIBIR, ctx),
  }
}

function escribir(estado, de, texto, ctx) {
  if (!estado.ids.includes(de) || de in estado.faroles || typeof texto !== 'string') return estado
  const farol = presentar(texto.slice(0, MAXIMO))
  if (!clave(farol)) return estado
  if (clave(farol) === clave(estado.dato.r)) {
    return estado.sabios.includes(de) ? estado : { ...estado, sabios: [...estado.sabios, de] }
  }
  return guardarFarol(estado, de, farol, ctx)
}

function guardarFarol(estado, de, farol, ctx) {
  if (!estado.ids.includes(de) || de in estado.faroles) return estado
  const nuevo = { ...estado, faroles: { ...estado.faroles, [de]: farol } }
  return estado.ids.every((id) => id in nuevo.faroles) ? aVotar(nuevo, ctx) : nuevo
}

/** La verdad, los faroles (los iguales, fundidos) y, si no llegan a cuatro, señuelos de reserva; todo barajado. */
function aVotar(estado, ctx) {
  const porClave = new Map([[clave(estado.dato.r), { texto: presentar(estado.dato.r), autores: [], verdad: true }]])
  for (const id of estado.ids) {
    const texto = estado.faroles[id]
    if (!texto) continue
    const k = clave(texto)
    if (!porClave.has(k)) porClave.set(k, { texto, autores: [], verdad: false })
    porClave.get(k).autores.push(id)
  }
  for (const reserva of ctx.azar.barajar(estado.dato.f)) {
    if (porClave.size >= MINIMO_OPCIONES) break
    const k = clave(reserva)
    if (!porClave.has(k)) porClave.set(k, { texto: presentar(reserva), autores: [], verdad: false })
  }
  return { ...estado, fase: 'votar', lista: ctx.azar.barajar([...porClave.values()]), plazo: conTiempo(estado, MS_VOTAR, ctx) }
}

function votar(estado, de, n) {
  if (!estado.ids.includes(de) || de in estado.votos || !Number.isInteger(n)) return estado
  const opcion = estado.lista[n]
  if (!opcion || opcion.autores.includes(de)) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: n } }
  return estado.ids.every((id) => id in nuevo.votos) ? aRevelar(nuevo) : nuevo
}

const votantesDe = ({ ids, votos }, n) => ids.filter((id) => votos[id] === n)

/** Lo que gana cada uno en la ronda: +2 por votar la verdad, +1 por cada voto a su farol, +1 por saberla al escribir. */
function ganancias(estado) {
  const ganan = Object.fromEntries(estado.ids.map((id) => [id, 0]))
  estado.lista.forEach((o, n) => {
    const votantes = votantesDe(estado, n)
    if (o.verdad) for (const id of votantes) ganan[id] += 2
    else for (const id of o.autores) ganan[id] += votantes.length
  })
  for (const id of estado.sabios) ganan[id] += 1
  return ganan
}

/** Se destapan primero los faroles (de menos a más votados; los de relleno, solo si han engañado) y al final la verdad. */
function aRevelar(estado) {
  const votos = (n) => votantesDe(estado, n).length
  const faroles = estado.lista.map((_, n) => n)
    .filter((n) => !estado.lista[n].verdad && (estado.lista[n].autores.length || votos(n)))
    .sort((a, b) => votos(a) - votos(b))
  const nuevo = { ...estado, fase: 'revelar', orden: [...faroles, estado.lista.findIndex((o) => o.verdad)], paso: 0, plazo: null }
  return faroles.length ? nuevo : sumar(nuevo)
}

/** Los puntos se apuntan al destapar la verdad: antes, el marcador delataría cuál es. */
function sumar(estado) {
  const ganan = ganancias(estado)
  return { ...estado, puntos: Object.fromEntries(estado.ids.map((id) => [id, estado.puntos[id] + ganan[id]])) }
}

function seguir(estado, ctx) {
  if (estado.paso < estado.orden.length - 1) {
    const paso = estado.paso + 1
    return paso === estado.orden.length - 1 ? sumar({ ...estado, paso }) : { ...estado, paso }
  }
  if (estado.ronda >= estado.opciones.rondas) return { ...estado, fase: 'fin' }
  return nuevaRonda(estado, ctx)
}
