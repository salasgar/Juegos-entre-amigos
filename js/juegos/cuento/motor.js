// Cuento disparatado: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada cuento: recogida → cuento → voto → resultado; al acabar el último, fin.
// En mesa la recogida va hueco a hueco en la pantalla común; en sala cada uno rellena los suyos a la vez.
import { cuentos, tipos } from '../../../datos/cuento.js'

export const MAXIMO = 40 // letras de una palabra

export default {
  id: 'cuento',

  opcionesPorDefecto() {
    return { cuentos: 3 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    return nuevoCuento({
      modo,
      opciones,
      ids: jugadores.map((j) => j.id),
      niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
      numero: 0,
      empieza: ctx.azar.entero(jugadores.length), // por quién empieza el reparto; va rotando
      usados: [], // títulos que ya han salido
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'recogida/palabra': return darPalabra(estado, accion)
      case 'recogida/ejemplo': return estado.modo === 'mesa' ? ponerEjemplo(estado, accion.hueco) : estado
      case 'recogida/forzar': return accion.anfitrion ? aCuento(estado) : estado
      case 'cuento/votar-ya': return accion.anfitrion ? aVoto(estado) : estado
      case 'voto/elegir': return estado.modo === 'mesa' ? elegirEnMesa(estado, accion.hueco) : estado
      case 'voto/votar': return estado.modo === 'sala' ? votar(estado, accion.de, accion.hueco) : estado
      case 'voto/forzar': return accion.anfitrion ? aResultado(estado) : estado
      case 'resultado/seguir': return accion.anfitrion ? siguiente(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, numero, ids, huecos, puntos } = estado
    const vista = { fase, numero, cuentos: estado.opciones.cuentos, puntos }
    if (fase === 'recogida') {
      // Nada del cuento ni de las palabras: ni siquiera el título.
      if (estado.modo === 'mesa') {
        const pedidos = huecos.filter((h) => h.de)
        const actual = pedidos.find((h) => h.palabra === null)
        return { ...vista, total: pedidos.length, hechas: pedidos.filter((h) => h.palabra !== null).length, peticion: peticion(estado, actual) }
      }
      const mios = huecos.filter((h) => h.de === id && id !== null)
      return {
        ...vista,
        total: mios.length,
        hechas: mios.filter((h) => h.palabra !== null).length,
        peticion: peticion(estado, mios.find((h) => h.palabra === null)),
        hechos: ids.filter((x) => huecos.every((h) => h.de !== x || h.palabra !== null)),
      }
    }
    Object.assign(vista, { titulo: estado.cuento.titulo, clase: estado.cuento.clase, trozos: montar(estado.cuento.texto, huecos) })
    if (fase === 'voto') {
      return {
        ...vista,
        votantes: votantes(estado),
        hanVotado: ids.filter((x) => x in estado.votos),
        miVoto: estado.votos[id] ?? null,
      }
    }
    if (fase === 'resultado' || fase === 'fin') {
      return { ...vista, recuento: estado.recuento }
    }
    return vista
  },

  aQuienToca: () => null, // todo se hace en la pantalla común
  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

// ---------- Recogida ----------

/** Lo que se le pide a quien le toca: la petición de su nivel, sin nada del cuento. */
function peticion(estado, hueco) {
  if (!hueco) return null
  const tipo = tipos[hueco.tipo]
  const nivel = estado.niveles[hueco.de]
  return { hueco: hueco.n, de: hueco.de, nivel, emoji: tipo.emoji, pide: tipo.pide[nivel], forma: tipo.forma, ej: tipo.ej }
}

/** Los huecos de un cuento en orden: [{ n, tipo }]. */
const huecosDe = (texto) => [...texto.matchAll(/\{(\d+):(\w+)\}/g)].map((m) => ({ n: Number(m[1]), tipo: m[2] }))

/**
 * Reparte los huecos: cada uno a quien menos lleve de entre los que tienen nivel para su tipo, por turnos. Primero los
 * que solo pueden hacer unos pocos, para que el reparto quede equilibrado. Si nadie llega al nivel, el hueco se queda
 * sin dueño y con la palabra de ejemplo. Se piden en el orden de los turnos, no en el del cuento.
 */
export function repartir(huecos, ids, niveles, empieza = 0) {
  const turnos = ids.map((_, i) => ids[(empieza + i) % ids.length])
  const lleva = Object.fromEntries(ids.map((id) => [id, 0]))
  const dueno = {}
  for (const h of [...huecos].sort((a, b) => tipos[b.tipo].min - tipos[a.tipo].min || a.n - b.n)) {
    const pueden = turnos.filter((id) => niveles[id] >= tipos[h.tipo].min)
    if (!pueden.length) continue
    const id = pueden.reduce((mejor, x) => (lleva[x] < lleva[mejor] ? x : mejor))
    dueno[h.n] = id
    lleva[id] += 1
  }
  const repartidos = huecos.map((h) => ({ ...h, de: dueno[h.n] ?? null, palabra: dueno[h.n] ? null : tipos[h.tipo].ej }))
  // En orden de turnos: la primera de cada uno, luego la segunda…
  const colas = turnos.map((id) => repartidos.filter((h) => h.de === id))
  const enOrden = []
  for (let i = 0; colas.some((c) => i < c.length); i++) for (const c of colas) if (c[i]) enOrden.push(c[i])
  return [...enOrden, ...repartidos.filter((h) => !h.de)]
}

function elegirCuento(estado, ctx) {
  const libres = cuentos.filter((c) => !estado.usados.includes(c.titulo))
  const bastantes = libres.filter((c) => huecosDe(c.texto).filter((h) => estado.ids.some((id) => estado.niveles[id] >= tipos[h.tipo].min)).length >= estado.ids.length)
  const titulos = (bastantes.length ? bastantes : libres).map((c) => c.titulo)
  const titulo = ctx.elegir('cuento', titulos)
  return cuentos.find((c) => c.titulo === titulo)
}

function nuevoCuento(estado, ctx) {
  const cuento = elegirCuento(estado, ctx)
  const empieza = estado.numero === 0 ? estado.empieza : (estado.empieza + 1) % estado.ids.length
  return {
    ...estado,
    fase: 'recogida',
    numero: estado.numero + 1,
    empieza,
    cuento,
    usados: [...estado.usados, cuento.titulo],
    huecos: repartir(huecosDe(cuento.texto), estado.ids, estado.niveles, empieza),
    votos: {}, // { quién vota: número de hueco }
    recuento: null,
  }
}

/** Deja una palabra presentable: sin signos en los extremos, sin espacios de más y sin la mayúscula del teclado. */
export function limpiar(texto, propio = false) {
  if (typeof texto !== 'string') return ''
  let x = texto.slice(0, 4 * MAXIMO).replace(/[{}]/g, '').replace(/\s+/g, ' ').replace(/^[\s¡!¿?.,;:"'«»“”()…]+|[\s¡!¿?.,;:"'«»“”()…]+$/g, '')
  x = [...x].slice(0, MAXIMO).join('').trim()
  if (!propio && /^\p{Lu}[\p{Ll}\s]/u.test(x)) x = x[0].toLowerCase() + x.slice(1)
  return x
}

/** El hueco que le toca rellenar ahora a quien manda la acción. */
function pendiente(estado, de) {
  return estado.huecos.find((h) => h.palabra === null && (estado.modo === 'mesa' || h.de === de))
}

function darPalabra(estado, accion) {
  const h = pendiente(estado, accion.de)
  if (!h || h.n !== accion.hueco) return estado
  const palabra = limpiar(accion.texto, tipos[h.tipo].propio)
  return palabra ? rellenar(estado, h.n, { palabra }) : estado
}

// «No se me ocurre»: la pone la aplicación y, como no es de nadie, no se puede votar.
function ponerEjemplo(estado, n) {
  const h = pendiente(estado, null)
  return h && h.n === n ? rellenar(estado, n, { palabra: tipos[h.tipo].ej, de: null }) : estado
}

function rellenar(estado, n, cambios) {
  const nuevo = { ...estado, huecos: estado.huecos.map((h) => (h.n === n ? { ...h, ...cambios } : h)) }
  return nuevo.huecos.every((h) => h.palabra !== null) ? aCuento(nuevo) : nuevo
}

const aCuento = (estado) => ({
  ...estado,
  fase: 'cuento',
  huecos: estado.huecos.map((h) => (h.palabra === null ? { ...h, palabra: tipos[h.tipo].ej, de: null } : h)),
})

// ---------- El cuento ya montado ----------

const inicioDeFrase = (antes) => /(^|[.!?…]\s+|[¡¿]\s*|:\s*[«“]\s*)$/.test(antes)
const mayuscula = (x) => x.charAt(0).toUpperCase() + x.slice(1)

/**
 * El cuento en trozos: `{ t }` es texto y `{ h, palabra, de }` una palabra puesta. Aquí se arreglan «de el» → «del»,
 * «a el» → «al» y las mayúsculas a principio de frase.
 */
export function montar(texto, huecos) {
  const trozos = []
  let previo = '' // todo lo escrito hasta ahora
  const partes = texto.split(/\{(\d+)(?::\w+)?\}/)
  for (let i = 0; i < partes.length; i += 2) {
    if (partes[i]) {
      trozos.push({ t: partes[i] })
      previo += partes[i]
    }
    if (i + 1 >= partes.length) break
    const h = huecos.find((x) => x.n === Number(partes[i + 1]))
    let palabra = h.palabra
    const contraccion = palabra.startsWith('el ') && previo.match(/(^|[\s«¡¿(“])([Dd]e|[Aa]) $/)
    if (contraccion) {
      const prep = contraccion[2]
      const ultimo = trozos[trozos.length - 1]
      ultimo.t = ultimo.t.slice(0, -(prep.length + 1))
      previo = previo.slice(0, -(prep.length + 1))
      if (!ultimo.t) trozos.pop()
      palabra = `${prep}l ${palabra.slice(3)}`
    }
    if (inicioDeFrase(previo)) palabra = mayuscula(palabra)
    // `original`, solo si el cuento la ha cambiado («del parque», «El gato»): el voto y el resultado enseñan la escrita.
    trozos.push(palabra === h.palabra ? { h: h.n, palabra, de: h.de } : { h: h.n, palabra, original: h.palabra, de: h.de })
    previo += palabra
  }
  return trozos
}

// ---------- Voto ----------

/** Las palabras que se pueden votar: las que ha puesto alguien. */
const votables = (estado) => estado.huecos.filter((h) => h.de)

/** En sala votan quienes tienen alguna palabra que no sea suya. */
const votantes = (estado) => estado.ids.filter((id) => votables(estado).some((h) => h.de !== id))

function aVoto(estado) {
  const nuevo = { ...estado, fase: 'voto' }
  return votables(estado).length ? nuevo : aResultado(nuevo)
}

function elegirEnMesa(estado, n) {
  const h = votables(estado).find((x) => x.n === n)
  return h ? aResultado(estado, [{ hueco: n, votos: 1, puntos: 2 }]) : estado
}

function votar(estado, de, n) {
  const h = votables(estado).find((x) => x.n === n)
  if (!estado.ids.includes(de) || !h || h.de === de || estado.votos[de] === n) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: n } }
  return votantes(nuevo).every((id) => id in nuevo.votos) ? aResultado(nuevo) : nuevo
}

/** `recuento`: las palabras con votos, de más a menos: [{ hueco, votos, puntos }]. */
function aResultado(estado, recuento) {
  const lista = recuento ?? votables(estado)
    .map((h) => ({ hueco: h.n, votos: Object.values(estado.votos).filter((n) => n === h.n).length }))
    .filter((x) => x.votos)
    .map((x) => ({ ...x, puntos: x.votos }))
    .sort((a, b) => b.votos - a.votos || a.hueco - b.hueco)
  const puntos = { ...estado.puntos }
  for (const x of lista) puntos[estado.huecos.find((h) => h.n === x.hueco).de] += x.puntos
  return { ...estado, fase: 'resultado', recuento: lista, puntos }
}

function siguiente(estado, ctx) {
  return estado.numero >= estado.opciones.cuentos ? { ...estado, fase: 'fin' } : nuevoCuento(estado, ctx)
}
