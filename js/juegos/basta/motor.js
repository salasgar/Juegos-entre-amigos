// ¡Basta!: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Sala: escribir → revision (categoría a categoría) → resumen → (otra ronda) → fin. Cada uno escribe en su móvil.
// Mesa («en voz alta»): presentar → [lectura] → turno → fallo → presentar… → fin. El móvil está en el centro.
import banco from '../../../datos/basta.js'
import { nivelDelGrupo } from '../../nucleo/niveles.js'
import { empiezaPor, normalizar } from '../../nucleo/texto.js'

export const CATEGORIAS = 6
export const LARGO = 30 // letras como mucho en una respuesta
export const DURACION = 90_000
export const PRISA = 10_000
export const VENTANA = 15_000 // en sala, lo que dura la posibilidad de cambiar letra o categorías
export const BONO = 5
const LECTURA = 8_000 // plazo de seguridad por si la voz no acaba
const OBLIGATORIAS = { 1: 3, 2: 3, 3: 5, 4: 6 }
export const SEGUNDOS = { 1: 12, 2: 10, 3: 7, 4: 5 }

/** Las letras que entran según el nivel: el menor de la mesa sin contar a los peques (que juegan con un mayor). */
export function letrasDe(nivel) {
  return Object.entries(banco.letras).filter(([n]) => Number(n) <= Math.max(2, nivel)).flatMap(([, l]) => l)
}

export default {
  id: 'basta',

  opcionesPorDefecto() {
    return { rondas: 5, fallos: 10 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const estado = {
      modo,
      opciones,
      ids: jugadores.map((j) => j.id),
      niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
      nivel: nivelDelGrupo(jugadores, { desde: 2 }),
      letrasUsadas: [],
      catsUsadas: [],
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }
    if (modo === 'mesa') return otraLetra({ ...estado, indice: ctx.azar.entero(jugadores.length), fallos: 0, turno: 0 }, ctx)
    return nuevaRonda({ ...estado, ronda: 0 }, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'escribir/escribir': return escribir(estado, accion)
      case 'escribir/cambiar': return cambiarEnSala(estado, accion, ctx)
      case 'presentar/cambiar': return cambiarEnMesa(estado, accion, ctx)
      case 'escribir/basta': return decirBasta(estado, accion, ctx)
      case 'escribir/tiempo': return ctx.ahora >= estado.fin ? aRevision(estado) : estado
      case 'escribir/forzar': return accion.anfitrion ? aRevision(estado) : estado
      case 'revision/protestar': return protestar(estado, accion)
      case 'revision/seguir': return accion.anfitrion && accion.cat === estado.cat ? siguienteCategoria(estado) : estado
      case 'resumen/seguir': return accion.anfitrion && accion.ronda === estado.ronda ? siguienteRonda(estado, ctx) : estado
      case 'presentar/comenzar': return empezarTurno(estado, ctx)
      case 'lectura/leido': return accion.turno === undefined || accion.turno === estado.turno ? cronometrar(estado, ctx) : estado
      case 'turno/dicho': return accion.turno === estado.turno ? dicho(estado, ctx) : estado
      case 'turno/novale': return accion.turno === estado.turno ? fallo(estado, 'novale') : estado
      case 'turno/tiempo': return ctx.ahora >= estado.fin ? fallo(estado, 'tiempo') : estado
      case 'fallo/seguir': return accion.turno === estado.turno ? trasElFallo(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { modo, fase, puntos } = estado
    if (modo === 'mesa') {
      const { letra, categoria, indice, ids, fallos, turno, fin, total, motivo, opciones } = estado
      return { fase, letra, categoria, quien: ids[indice], fallos, maximo: opciones.fallos, turno, fin, total, motivo, puntos }
    }
    const { ronda, letra, categorias, corte, opciones } = estado
    const vista = { fase, ronda, rondas: opciones.rondas, letra, categorias, puntos, basta: corte }
    if (fase === 'escribir') {
      return {
        ...vista,
        cambio: puedeCambiar(estado) ? estado.cambioHasta : null, // hasta cuándo se pueden pedir otra letra u otras categorías
        fin: estado.fin,
        total: corte ? PRISA : DURACION,
        obligatorias: estado.ids.includes(id) ? OBLIGATORIAS[estado.niveles[id]] : CATEGORIAS,
        mias: estado.respuestas[id] ?? vacias(),
      }
    }
    if (fase === 'revision') return { ...vista, cat: estado.cat, lista: revisar(estado, estado.cat) }
    return { ...vista, ganados: estado.ganados, bono: estado.bono }
  },

  aQuienToca: () => null,

  plazo(estado) {
    const { fase, fin, turno } = estado
    if (fase === 'escribir' || fase === 'turno') return { fin, accion: { tipo: 'tiempo' } }
    if (fase === 'lectura') return { fin, accion: { tipo: 'leido', turno } }
    return null
  },

  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

// ───────────────────────── Sala ─────────────────────────

const vacias = () => Array(CATEGORIAS).fill('')

/** Una letra que no haya salido (si ya han salido todas, se empieza otra vez). */
function sacarLetra(estado, ctx) {
  const todas = letrasDe(estado.nivel)
  let libres = todas.filter((l) => !estado.letrasUsadas.includes(l))
  let usadas = estado.letrasUsadas
  if (!libres.length) {
    libres = todas.filter((l) => l !== estado.letra)
    usadas = []
  }
  const letra = ctx.azar.elegir(libres)
  return { ...estado, letra, letrasUsadas: [...usadas, letra] }
}

/** `n` categorías de dificultad `d` sin repetir las de esta partida. */
function sacarCategorias(estado, ctx, d, n) {
  const deD = banco.categorias.filter((c) => c.d === d)
  let libres = deD.filter((c) => !estado.catsUsadas.includes(c.t))
  if (libres.length < n) libres = deD
  return ctx.elegir(`basta.${d}`, libres, n)
}

/** Dos de cada dificultad; si nadie pasa de niño, tres fáciles y tres medias. */
const repartoDeCategorias = (estado) => (Math.max(...Object.values(estado.niveles)) <= 2 ? [[1, 3], [2, 3]] : [[1, 2], [2, 2], [3, 2]])

function nuevaRonda(estado, ctx) {
  const categorias = repartoDeCategorias(estado).flatMap(([d, n]) => sacarCategorias(estado, ctx, d, n))
  return {
    ...sacarLetra(estado, ctx),
    fase: 'escribir',
    ronda: estado.ronda + 1,
    categorias,
    catsUsadas: [...estado.catsUsadas, ...categorias.map((c) => c.t)],
    respuestas: {},
    corte: null, // quién ha dicho «¡Basta!»
    fin: ctx.ahora + DURACION,
    cambioHasta: ctx.ahora + VENTANA,
    cat: 0,
    protestas: {}, // { 'categoría/autor': [quién protesta] }
  }
}

const limpia = (texto) => String(texto).slice(0, LARGO)

function escribir(estado, { de, i, texto }) {
  if (!estado.ids.includes(de) || estado.corte === de) return estado
  if (!Number.isInteger(i) || i < 0 || i >= CATEGORIAS || typeof texto !== 'string') return estado
  const mias = estado.respuestas[de] ?? vacias()
  if (mias[i] === limpia(texto)) return estado
  return { ...estado, respuestas: { ...estado.respuestas, [de]: mias.map((x, k) => (k === i ? limpia(texto) : x)) } }
}

/** ¿Puede decir «¡Basta!» con estas respuestas y este nivel? */
export const puedeBasta = (respuestas, letra, obligatorias) =>
  respuestas.slice(0, obligatorias).every((r) => empiezaPor(r, letra))

function decirBasta(estado, { de, respuestas }, ctx) {
  if (!estado.ids.includes(de) || estado.corte) return estado
  if (!Array.isArray(respuestas) || respuestas.length !== CATEGORIAS || respuestas.some((r) => typeof r !== 'string')) return estado
  const mias = respuestas.map(limpia)
  if (!puedeBasta(mias, estado.letra, OBLIGATORIAS[estado.niveles[de]])) return estado
  return { ...estado, respuestas: { ...estado.respuestas, [de]: mias }, corte: de, fin: ctx.ahora + PRISA }
}

/** Quien dirige puede pedir otra letra u otras categorías mientras nadie haya contestado y pasen pocos segundos. */
const puedeCambiar = (estado) => !estado.corte && Object.keys(estado.respuestas).length === 0 && Number.isFinite(estado.cambioHasta)

function cambiarEnSala(estado, { anfitrion, que }, ctx) {
  if (anfitrion !== true || !puedeCambiar(estado) || ctx.ahora >= estado.cambioHasta) return estado
  const nuevo = { ...estado, fin: ctx.ahora + DURACION, cambioHasta: ctx.ahora + VENTANA }
  if (que === 'letra') return sacarLetra(nuevo, ctx)
  if (que !== 'categorias') return estado
  const categorias = repartoDeCategorias(estado).flatMap(([d, n]) => sacarCategorias(estado, ctx, d, n))
  return { ...nuevo, categorias, catsUsadas: [...estado.catsUsadas, ...categorias.map((c) => c.t)] }
}

const aRevision = (estado) => ({ ...estado, fase: 'revision', cat: 0 })

/** Las respuestas de una categoría con su puntuación, en el orden de los jugadores. */
export function revisar(estado, cat) {
  const { ids, letra, respuestas, protestas } = estado
  const lista = ids.map((id) => {
    const texto = (respuestas[id]?.[cat] ?? '').trim()
    const clave = normalizar(texto)
    return { id, texto, clave, estado: clave === '' ? 'vacia' : empiezaPor(texto, letra) ? '' : 'letra' }
  })
  return lista.map(({ id, texto, clave, estado: mal }) => {
    const tipo = mal || (lista.some((o) => o.id !== id && !o.estado && o.clave === clave) ? 'repetida' : 'unica')
    const contra = protestas[`${cat}/${id}`] ?? []
    const anulada = contra.length * 2 > ids.length - 1 // más de la mitad de los demás
    const puntos = anulada ? 0 : { unica: 10, repetida: 5 }[tipo] ?? 0
    return { id, texto, estado: tipo, protestas: contra, anulada, puntos }
  })
}

function protestar(estado, { de, id, cat }) {
  if (cat !== estado.cat || !estado.ids.includes(de) || !estado.ids.includes(id) || de === id) return estado
  const respuesta = revisar(estado, cat).find((r) => r.id === id)
  if (respuesta.estado !== 'unica' && respuesta.estado !== 'repetida') return estado // ya vale 0
  const clave = `${cat}/${id}`
  const antes = estado.protestas[clave] ?? []
  const ahora = antes.includes(de) ? antes.filter((x) => x !== de) : [...antes, de]
  return { ...estado, protestas: { ...estado.protestas, [clave]: ahora } }
}

function siguienteCategoria(estado) {
  return estado.cat < CATEGORIAS - 1 ? { ...estado, cat: estado.cat + 1 } : aResumen(estado)
}

function aResumen(estado) {
  const tabla = estado.categorias.map((_, c) => revisar(estado, c))
  const ganados = Object.fromEntries(estado.ids.map((id, k) => [id, tabla.reduce((s, lista) => s + lista[k].puntos, 0)]))
  // El bono de «¡Basta!»: todas sus obligatorias han quedado válidas.
  const quien = estado.corte
  const k = estado.ids.indexOf(quien)
  const bono = quien && tabla.slice(0, OBLIGATORIAS[estado.niveles[quien]]).every((lista) => lista[k].puntos > 0) ? quien : null
  if (bono) ganados[bono] += BONO
  const puntos = Object.fromEntries(estado.ids.map((id) => [id, estado.puntos[id] + ganados[id]]))
  return { ...estado, fase: 'resumen', ganados, bono, puntos }
}

function siguienteRonda(estado, ctx) {
  return estado.ronda >= estado.opciones.rondas ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx)
}

// ───────────────────────── Mesa ─────────────────────────

/** Una letra y una categoría nuevas. La categoría es más fácil cuanto más pequeños los haya. */
function otraLetra(estado, ctx) {
  return {
    ...sacarLetra(estado, ctx),
    ...conCategoriaNueva(estado, ctx),
    fase: 'presentar',
    fin: null,
    total: null,
    motivo: null,
  }
}

/** En mesa, antes de pulsar «¡Ya!», quien lleva el móvil puede pedir otra letra o otra categoría. */
function cambiarEnMesa(estado, { anfitrion, que }, ctx) {
  if (anfitrion !== true) return estado
  if (que === 'letra') return sacarLetra(estado, ctx)
  if (que === 'categorias') return { ...estado, ...conCategoriaNueva(estado, ctx) }
  return estado
}

function conCategoriaNueva(estado, ctx) {
  const menor = Math.min(...Object.values(estado.niveles))
  const tope = menor === 1 ? 1 : menor === 2 ? 2 : 3
  const posibles = banco.categorias.filter((c) => c.d <= tope)
  let libres = posibles.filter((c) => !estado.catsUsadas.includes(c.t))
  if (!libres.length) libres = posibles
  const categoria = ctx.elegir(`basta.voz.${tope}`, libres)
  return { categoria, catsUsadas: [...estado.catsUsadas, categoria.t] }
}

const nivelEnTurno = (estado) => estado.niveles[estado.ids[estado.indice]]

/** A los peques se les lee primero la categoría y el tiempo empieza al acabar. */
function empezarTurno(estado, ctx) {
  const nuevo = { ...estado, turno: estado.turno + 1 }
  if (nivelEnTurno(nuevo) === 1) return { ...nuevo, fase: 'lectura', fin: ctx.ahora + LECTURA, total: LECTURA }
  return cronometrar(nuevo, ctx)
}

function cronometrar(estado, ctx) {
  const total = SEGUNDOS[nivelEnTurno(estado)] * 1000
  return { ...estado, fase: 'turno', fin: ctx.ahora + total, total }
}

const elSiguiente = (estado) => ({ ...estado, indice: (estado.indice + 1) % estado.ids.length })

function dicho(estado, ctx) {
  const id = estado.ids[estado.indice]
  return empezarTurno(elSiguiente({ ...estado, puntos: { ...estado.puntos, [id]: estado.puntos[id] + 1 } }), ctx)
}

const fallo = (estado, motivo) => ({ ...estado, fase: 'fallo', motivo, fallos: estado.fallos + 1, fin: null, total: null })

function trasElFallo(estado, ctx) {
  if (estado.fallos >= estado.opciones.fallos) return { ...estado, fase: 'fin' }
  return otraLetra(elSiguiente(estado), ctx)
}
