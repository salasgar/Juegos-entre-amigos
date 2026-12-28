// Patata caliente: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: listos → (lectura, si quien la tiene es de nivel 1) → turno → … → explosion → listos… → fin
//
// La mecha es secreta: `explotaEn`, `resta` y `acelera` viven solo en el estado y nunca salen en la vista.
import retos from '../../../datos/patata.js'

/** Duración de la mecha, en segundos, según la opción. */
export const MECHAS = { corta: [12, 30], normal: [20, 60], larga: [40, 90] }
/** En los últimos segundos (entre estos dos, al azar) el tic-tac se acelera. */
export const ACELERA = [3, 8]
export const VIDAS = 3
/** Nadie explota en los primeros milisegundos de su turno. */
export const gracia = (nivel) => (nivel <= 2 ? 4000 : 1500)
/** Si la vista no avisa de que ha acabado de leer, la mecha vuelve a correr sola. */
const LECTURA_MAXIMA = 20_000

export default {
  id: 'patata',

  opcionesPorDefecto({ jugadores = [] } = {}) {
    return { rondas: 8, mecha: 'normal', eliminacion: false, vidas: jugadores.length >= 7 ? 2 : VIDAS }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const gente = jugadores.map(({ id, nivel }) => ({ id, nivel }))
    const estado = {
      modo,
      opciones,
      jugadores: gente,
      fase: 'listos',
      ronda: 1,
      sentido: 1,
      quien: ctx.azar.elegir(gente).id,
      empieza: null, // quién empezó la ronda en curso (para repetirla si se anula)
      retos: {},
      mecha: null, // { resta, acelera, explotaEn, lecturaHasta }
      rapido: false,
      puntos: Object.fromEntries(gente.map((j) => [j.id, 0])),
      vidas: Object.fromEntries(gente.map((j) => [j.id, opciones.vidas ?? VIDAS])),
      repetida: false,
    }
    return prepararRonda(estado, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'listos/encender': return pasarA(estado, estado.quien, ctx)
      case 'lectura/leido': return correr(estado, ctx)
      case 'turno/paso': return ctx.ahora >= estado.mecha.explotaEn ? explotar(estado) : pasarA(estado, siguiente(estado), ctx)
      case 'turno/acelerar':
        return !estado.rapido && ctx.ahora >= estado.mecha.explotaEn - estado.mecha.acelera ? { ...estado, rapido: true } : estado
      case 'turno/explotar': return ctx.ahora >= estado.mecha.explotaEn ? explotar(estado) : estado
      case 'explosion/siguiente': return contarRonda(estado, ctx)
      case 'explosion/anular': return prepararRonda({ ...estado, quien: estado.empieza, repetida: true }, ctx)
      default: return estado // una acción que no toca no hace nada
    }
  },

  // Todo se ve en el móvil que se pasa. Lo único secreto es la mecha: la vista solo sabe si el tic-tac va deprisa.
  vistaDe(estado) {
    const { fase, ronda, quien, rapido, puntos, sentido, repetida } = estado
    const { eliminacion, rondas } = estado.opciones
    const vivos = enJuego(estado)
    return {
      fase,
      ronda,
      rondas: eliminacion ? null : rondas,
      quien,
      despues: fase === 'fin' ? null : siguiente(estado),
      reto: fase === 'turno' || fase === 'lectura' || fase === 'explosion' ? estado.retos[quien] : null,
      enVozAlta: nivelDe(estado, quien) === 1,
      rapido: fase === 'turno' && rapido,
      sentido,
      repetida,
      puntos,
      vidas: eliminacion ? estado.vidas : null,
      vivos: vivos.map((j) => j.id),
      // ¿Acaba la partida si esta explosión vale?
      ultima: fase === 'explosion' && esLaUltima(estado),
    }
  },

  aQuienToca: () => null,

  plazo(estado) {
    const { fase, mecha, rapido } = estado
    if (fase === 'lectura') return { fin: mecha.lecturaHasta, accion: { tipo: 'leido' } }
    if (fase !== 'turno') return null
    return rapido
      ? { fin: mecha.explotaEn, accion: { tipo: 'explotar' } }
      : { fin: mecha.explotaEn - mecha.acelera, accion: { tipo: 'acelerar' } }
  },

  terminado: (estado) => estado.fase === 'fin',

  // Un punto por cada ronda superada. En eliminación ordena igual: quien aguanta más, más puntos.
  puntuaciones: (estado) => estado.puntos,
}

const nivelDe = (estado, id) => estado.jugadores.find((j) => j.id === id).nivel

const enJuego = ({ jugadores, vidas, opciones }) => jugadores.filter((j) => !opciones.eliminacion || vidas[j.id] > 0)

/** El siguiente en el corro, en el sentido de la ronda, saltándose a los eliminados. */
function siguiente(estado, desde = estado.quien) {
  const { jugadores, sentido } = estado
  const n = jugadores.length
  const vivos = new Set(enJuego(estado).map((j) => j.id))
  let i = jugadores.findIndex((j) => j.id === desde)
  do i = (i + sentido + n) % n
  while (!vivos.has(jugadores[i].id))
  return jugadores[i].id
}

/** Sortea los retos (cada uno, de su nivel) y la mecha. La ronda espera a que alguien la encienda. */
function prepararRonda(estado, ctx) {
  const vivos = enJuego(estado)
  const elegidos = {}
  for (const nivel of new Set(vivos.map((j) => j.nivel))) {
    const deEse = vivos.filter((j) => j.nivel === nivel)
    const lista = ctx.elegir(`patata.${nivel}`, retos[nivel], deEse.length)
    deEse.forEach((j, i) => { elegidos[j.id] = lista[i] })
  }
  const [corta, larga] = MECHAS[estado.opciones.mecha] ?? MECHAS.normal
  const enMs = ([min, max]) => (min + ctx.azar.entero(max - min + 1)) * 1000
  return {
    ...estado,
    fase: 'listos',
    empieza: estado.quien,
    retos: elegidos,
    mecha: { resta: enMs([corta, larga]), acelera: enMs(ACELERA), explotaEn: null, lecturaHasta: null },
    rapido: false,
  }
}

/** La bomba llega a `quien`. A los peques se les lee antes el reto, con la mecha parada. */
function pasarA(estado, quien, ctx) {
  const { mecha } = estado
  const resta = mecha.explotaEn === null ? mecha.resta : mecha.explotaEn - ctx.ahora
  const parada = { ...estado, quien, mecha: { ...mecha, resta, explotaEn: null, lecturaHasta: null } }
  if (nivelDe(estado, quien) !== 1) return correr(parada, ctx)
  return { ...parada, fase: 'lectura', mecha: { ...parada.mecha, lecturaHasta: ctx.ahora + LECTURA_MAXIMA } }
}

function correr(estado, ctx) {
  const resta = Math.max(estado.mecha.resta, gracia(nivelDe(estado, estado.quien)))
  return { ...estado, fase: 'turno', mecha: { ...estado.mecha, resta, explotaEn: ctx.ahora + resta, lecturaHasta: null } }
}

const explotar = (estado) => ({ ...estado, fase: 'explosion', rapido: false })

function esLaUltima(estado) {
  if (!estado.opciones.eliminacion) return estado.ronda >= estado.opciones.rondas
  const vivos = enJuego(estado)
  return vivos.length === 2 && estado.vidas[estado.quien] === 1
}

/** La explosión vale: un punto para todos los demás (y una vida menos, si se juega a eliminar). */
function contarRonda(estado, ctx) {
  const puntos = { ...estado.puntos }
  for (const { id } of enJuego(estado)) if (id !== estado.quien) puntos[id] += 1
  const vidas = estado.opciones.eliminacion ? { ...estado.vidas, [estado.quien]: estado.vidas[estado.quien] - 1 } : estado.vidas
  const tras = { ...estado, puntos, vidas, repetida: false }
  if (esLaUltima(estado)) return { ...tras, fase: 'fin', rapido: false }
  // Empieza quien ha perdido (o, si se ha quedado sin vidas, el siguiente), y el corro cambia de sentido.
  const girado = { ...tras, ronda: estado.ronda + 1, sentido: -estado.sentido }
  const quien = enJuego(girado).some((j) => j.id === estado.quien) ? estado.quien : siguiente(girado, estado.quien)
  return prepararRonda({ ...girado, quien }, ctx)
}
