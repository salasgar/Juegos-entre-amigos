// Teléfono loco: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// En sala: (frase, si cada uno escribe la suya) → paso 0…P-1, todos a la vez → final → voto → corazones, cadena a cadena.
// En mesa: en cada ronda, una cadena: paso 0…P-1 pasando el móvil → final → voto del grupo → corazones.
// Los pasos pares se dibujan y los impares se escriben.
import banco from '../../../datos/telefono.js'
import { normalizar, separarEmoji } from '../../nucleo/texto.js'
import { limpiar, validar } from './trazos.js'

export const MAX_PASOS = { sala: 6, mesa: 8 }
export const MAX_TEXTO = 80
export const MAX_FRASE = 60
export const VACIO = '???'
/** Margen entre que se acaba el tiempo a la vista y que el motor cierra: para que llegue el dibujo a medias. */
export const MARGEN = { sala: 4000, mesa: 1500 }

export const tipoDePaso = (k) => (k % 2 === 0 ? 'dibujo' : 'texto')

/** Segundos para hacer un paso, según quién lo hace. */
export function segundos(tipo, nivel) {
  if (tipo === 'dibujo') return nivel <= 2 ? 100 : 75
  return nivel <= 2 ? 60 : 45
}

export default {
  id: 'telefono',

  opcionesPorDefecto() {
    return { rondas: 2, frasesPropias: false }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const base = {
      modo,
      opciones,
      ids,
      niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
      ronda: 1,
      empieza: ctx.azar.entero(ids.length), // en mesa, quién abre la primera cadena
      cadenas: [],
      paso: 0,
      fines: {}, // { id: hora a la que se le acaba el tiempo }
      actual: 0, // en el final, qué cadena se enseña
    }
    if (modo === 'mesa') return nuevaRondaMesa(base, ctx)
    const orden = ctx.azar.barajar(ids)
    if (opciones.frasesPropias) {
      return conPlazos({ ...base, orden, fase: 'frase', frases: {} }, ids, (id) => segundos('texto', base.niveles[id]), ctx)
    }
    return empezarCadenas({ ...base, orden }, {}, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'frase/listo': return ponerFrase(estado, accion, ctx)
      case 'frase/forzar': return accion.anfitrion ? forzar(estado, ctx) : estado
      case 'frase/tiempo': return vencido(estado, ctx) ? empezarCadenas(estado, estado.frases, ctx) : estado
      case 'paso/destapar': return destapar(estado, accion.de, ctx)
      case 'paso/listo': return entregar(estado, accion, ctx)
      case 'paso/forzar': return accion.anfitrion && estado.modo === 'sala' ? forzar(estado, ctx) : estado
      case 'paso/tiempo': return vencido(estado, ctx) ? cerrarPaso(estado, ctx) : estado
      case 'final/siguiente': return accion.anfitrion && aTiempo(estado, accion) ? mostrarMas(estado) : estado
      case 'voto/votar': return votar(estado, accion)
      case 'voto/forzar': return accion.anfitrion && estado.modo === 'sala' ? aCorazones(estado) : estado
      case 'corazones/siguiente': return accion.anfitrion && aTiempo(estado, accion) ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, modo, ids, paso, puntos, ronda } = estado
    const base = { fase, ronda, rondas: modo === 'mesa' ? estado.opciones.rondas : 1, puntos }
    if (fase === 'frase') {
      return {
        ...base,
        listos: ids.filter((x) => x in estado.frases),
        fin: estado.fines[id] ?? null,
        total: segundos('texto', estado.niveles[id] ?? 4) * 1000,
      }
    }
    if (fase === 'paso') return { ...base, ...vistaPaso(estado, id) }
    if (fase === 'fin') return base
    const cadena = estado.cadenas[estado.actual]
    const vista = { ...base, cadena: estado.actual + 1, cadenas: estado.cadenas.length, dueno: cadena.dueno }
    if (fase === 'final') {
      return { ...vista, items: items(cadena).slice(0, estado.visto), quedan: items(cadena).length - estado.visto }
    }
    vista.items = items(cadena)
    if (fase === 'voto') {
      return { ...vista, hanVotado: ids.filter((x) => x in estado.votos), miVoto: estado.votos[id] ?? null }
    }
    return {
      ...vista,
      corazones: estado.corazones,
      intacta: estado.intacta,
      ultima: estado.actual + 1 >= estado.cadenas.length && (modo === 'sala' || ronda >= estado.opciones.rondas),
      paso,
    }
  },

  aQuienToca(estado) {
    if (estado.fase !== 'paso') return null
    return { id: estado.cadenas[0].orden[estado.paso], privado: true }
  },

  plazo(estado) {
    if (estado.fase !== 'frase' && estado.fase !== 'paso') return null
    const fines = pendientes(estado).map((id) => estado.fines[id]).filter((f) => f != null)
    if (!fines.length) return null
    return { fin: Math.max(...fines) + MARGEN[estado.modo], accion: { tipo: 'tiempo' } }
  },

  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

// ── Las cadenas ──

/** Quién hace el paso `k` de la cadena `c`. */
const autorDe = (estado, c, k) => estado.cadenas[c].orden[k]

/** Los que aún tienen algo que hacer en la fase. */
function pendientes(estado) {
  if (estado.fase === 'frase') return estado.ids.filter((id) => !(id in estado.frases))
  return estado.cadenas.map((_, c) => autorDe(estado, c, estado.paso))
    .filter((_, c) => estado.cadenas[c].pasos.length === estado.paso)
}

const nuevaFrase = (estado, id, ctx) => {
  const nivel = estado.niveles[id]
  return ctx.elegir(`telefono.${nivel}`, banco[nivel])
}

/** En sala: una cadena por jugador, y cada paso va al siguiente de `orden`, así nadie trabaja dos veces en la misma. */
function empezarCadenas(estado, propias, ctx) {
  const { orden } = estado
  const n = orden.length
  const pasos = Math.min(n, MAX_PASOS.sala)
  const cadenas = orden.map((dueno, c) => ({
    dueno,
    frase: propias[dueno] || nuevaFrase(estado, dueno, ctx),
    propia: Boolean(propias[dueno]),
    orden: Array.from({ length: pasos }, (_, k) => orden[(c + k) % n]),
    pasos: [],
  }))
  const { frases, ...resto } = estado
  return empezarPaso({ ...resto, cadenas, paso: 0 }, ctx)
}

/** En mesa: una cadena. Los peques, en los pasos de dibujar siempre que se pueda. */
export function ordenDeMesa(ids, niveles, inicio, pasos) {
  const elegidos = Array.from({ length: pasos }, (_, i) => ids[(inicio + i) % ids.length])
  const peques = elegidos.filter((id) => niveles[id] === 1)
  const resto = elegidos.filter((id) => niveles[id] !== 1)
  return elegidos.map((_, k) => {
    const primero = k % 2 === 0 ? peques : resto
    return (primero.length ? primero : k % 2 === 0 ? resto : peques).shift()
  })
}

function nuevaRondaMesa(estado, ctx) {
  const n = estado.ids.length
  const pasos = Math.min(n, MAX_PASOS.mesa)
  // Cada ronda empieza por otro; si sobran jugadores, por los que se quedaron fuera.
  const salto = n > pasos ? pasos : 1
  const inicio = (estado.empieza + (estado.ronda - 1) * salto) % n
  const orden = ordenDeMesa(estado.ids, estado.niveles, inicio, pasos)
  const cadena = { dueno: orden[0], frase: nuevaFrase(estado, orden[0], ctx), propia: false, orden, pasos: [] }
  return { ...estado, fase: 'paso', cadenas: [cadena], paso: 0, actual: 0, fines: {} }
}

// ── Los pasos ──

function conPlazos(estado, ids, cuanto, ctx) {
  return { ...estado, fines: Object.fromEntries(ids.map((id) => [id, ctx.ahora + cuanto(id) * 1000])) }
}

function empezarPaso(estado, ctx) {
  const nuevo = { ...estado, fase: 'paso', fines: {} }
  if (estado.modo === 'mesa') return nuevo // el tiempo empieza cuando tiene el móvil
  return conPlazos(nuevo, pendientes(nuevo), (id) => segundos(tipoDePaso(nuevo.paso), nuevo.niveles[id]), ctx)
}

function destapar(estado, de, ctx) {
  if (estado.modo !== 'mesa' || de !== autorDe(estado, 0, estado.paso) || estado.fines[de] != null) return estado
  return conPlazos(estado, [de], () => segundos(tipoDePaso(estado.paso), estado.niveles[de]), ctx)
}

const textoLimpio = (texto, maximo) => String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, maximo)

function ponerFrase(estado, accion, ctx) {
  const id = accion.de
  if (!estado.ids.includes(id) || id in estado.frases || typeof accion.texto !== 'string') return estado
  const texto = textoLimpio(accion.texto, MAX_FRASE)
  const frases = { ...estado.frases, [id]: texto || null } // en blanco, saldrá una del banco
  const nuevo = { ...estado, frases }
  return estado.ids.every((x) => x in frases) ? empezarCadenas(nuevo, frases, ctx) : nuevo
}

function entregar(estado, accion, ctx) {
  const { paso } = estado
  if (accion.paso !== paso) return estado // llega tarde, de un paso anterior
  const c = estado.cadenas.findIndex((cadena, i) => cadena.pasos.length === paso && autorDe(estado, i, paso) === accion.de)
  if (c < 0) return estado
  const tipo = tipoDePaso(paso)
  let hecho
  if (tipo === 'dibujo') {
    if (!validar(accion.trazos)) return estado
    hecho = { tipo, autor: accion.de, trazos: limpiar(accion.trazos) }
  } else {
    if (typeof accion.texto !== 'string') return estado
    hecho = { tipo, autor: accion.de, texto: textoLimpio(accion.texto, MAX_TEXTO) || VACIO }
  }
  const cadenas = estado.cadenas.map((cadena, i) => (i === c ? { ...cadena, pasos: [...cadena.pasos, hecho] } : cadena))
  const nuevo = { ...estado, cadenas }
  return cadenas.every((cadena) => cadena.pasos.length > paso) ? cerrarPaso(nuevo, ctx) : nuevo
}

/** «Seguir sin esperar»: se acaba el tiempo ya, y queda el margen para que lleguen los dibujos a medias. */
function forzar(estado, ctx) {
  if (pendientes(estado).every((id) => estado.fines[id] <= ctx.ahora)) return estado
  const fines = { ...estado.fines }
  for (const id of pendientes(estado)) fines[id] = Math.min(fines[id], ctx.ahora)
  return { ...estado, fines }
}

function vencido(estado, ctx) {
  const plazo = pendientes(estado).map((id) => estado.fines[id])
  return plazo.length > 0 && plazo.every((f) => f != null) && ctx.ahora >= Math.max(...plazo) + MARGEN[estado.modo]
}

/** Cierra el paso: a quien no ha entregado se le pone un dibujo vacío o «???». */
function cerrarPaso(estado, ctx) {
  const { paso } = estado
  const tipo = tipoDePaso(paso)
  const cadenas = estado.cadenas.map((cadena) => {
    if (cadena.pasos.length > paso) return cadena
    const vacio = tipo === 'dibujo' ? { trazos: [] } : { texto: VACIO }
    return { ...cadena, pasos: [...cadena.pasos, { tipo, autor: cadena.orden[paso], ...vacio }] }
  })
  const nuevo = { ...estado, cadenas }
  if (paso + 1 < cadenas[0].orden.length) return empezarPaso({ ...nuevo, paso: paso + 1 }, ctx)
  return { ...nuevo, fase: 'final', actual: 0, visto: 1, fines: {} }
}

function vistaPaso(estado, id) {
  const { paso, cadenas, ids } = estado
  const tipo = tipoDePaso(paso)
  const hechos = cadenas.filter((c) => c.pasos.length > paso).map((c) => c.pasos[paso].autor)
  const c = cadenas.findIndex((cadena) => cadena.orden[paso] === id)
  const vista = {
    paso,
    pasos: cadenas[0].orden.length,
    tipo,
    listos: ids.filter((x) => hechos.includes(x)),
    // En sala, quien no tiene nada que hacer en este paso (no pasa: todos trabajan) no recibe consigna.
    consigna: null,
    fin: estado.fines[id] ?? null,
    total: segundos(tipo, estado.niveles[id] ?? 4) * 1000,
    hecho: hechos.includes(id),
  }
  if (c < 0 || vista.hecho) return vista
  const cadena = cadenas[c]
  // Solo lo del paso anterior, y sin decir de quién es ni de qué cadena.
  vista.consigna = paso === 0 ? { texto: cadena.frase }
    : tipo === 'texto' ? { trazos: cadena.pasos[paso - 1].trazos }
      : { texto: cadena.pasos[paso - 1].texto }
  return vista
}

// ── El final ──

/** La frase inicial y los pasos, en orden. */
const items = (cadena) => [
  { tipo: 'frase', texto: cadena.frase, autor: cadena.propia ? cadena.dueno : null },
  ...cadena.pasos,
]

/**
 * «Siguiente» lleva la pantalla en que se tocó (`cadena` y, en el final, `vistos`). En sala, dos toques seguidos con la
 * red lenta llegan los dos: el segundo trae una pantalla que ya no es la de ahora y no cuenta.
 */
const aTiempo = (estado, { cadena, vistos }) => (cadena === undefined || cadena === estado.actual + 1)
  && (vistos === undefined || estado.fase !== 'final' || vistos === estado.visto)

function mostrarMas(estado) {
  const total = items(estado.cadenas[estado.actual]).length
  if (estado.visto < total) return { ...estado, visto: estado.visto + 1 }
  return { ...estado, fase: 'voto', votos: {} }
}

/** En mesa vota el grupo (un voto); en sala, cada uno el suyo, nunca un paso propio. `item`: 1 = primer dibujo. */
function votar(estado, accion) {
  const cadena = estado.cadenas[estado.actual]
  const hecho = cadena.pasos[accion.item - 1]
  if (!Number.isInteger(accion.item) || !hecho) return estado
  if (estado.modo === 'mesa') {
    return accion.anfitrion ? aCorazones({ ...estado, votos: { grupo: accion.item } }) : estado
  }
  const de = accion.de
  if (!estado.ids.includes(de) || hecho.autor === de || estado.votos[de] === accion.item) return estado
  const votos = { ...estado.votos, [de]: accion.item }
  const nuevo = { ...estado, votos }
  return estado.ids.every((id) => id in votos) ? aCorazones(nuevo) : nuevo
}

const ARTICULOS = new Set(['un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las'])
const esencia = (texto) => normalizar(separarEmoji(texto).texto).split(' ').filter((p) => !ARTICULOS.has(p)).join(' ')

/** ¿El último texto dice lo mismo que la frase inicial? */
export function llegaIntacta(cadena) {
  const textos = cadena.pasos.filter((p) => p.tipo === 'texto')
  const ultimo = textos[textos.length - 1]
  const frase = esencia(cadena.frase)
  return Boolean(ultimo) && frase !== '' && esencia(ultimo.texto) === frase
}

function aCorazones(estado) {
  const cadena = estado.cadenas[estado.actual]
  const corazones = {}
  const puntos = { ...estado.puntos }
  for (const item of Object.values(estado.votos)) {
    corazones[item] = (corazones[item] ?? 0) + 1
    puntos[cadena.pasos[item - 1].autor] += 1
  }
  const intacta = llegaIntacta(cadena)
  if (intacta) for (const id of new Set(cadena.orden)) puntos[id] += 1
  return { ...estado, fase: 'corazones', corazones, intacta, puntos }
}

function siguiente(estado, ctx) {
  if (estado.actual + 1 < estado.cadenas.length) return { ...estado, fase: 'final', actual: estado.actual + 1, visto: 1 }
  if (estado.modo === 'mesa' && estado.ronda < estado.opciones.rondas) {
    return nuevaRondaMesa({ ...estado, ronda: estado.ronda + 1 }, ctx)
  }
  return { ...estado, fase: 'fin' }
}
