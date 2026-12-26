// Dedos rápidos: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: anuncio → juego → resultado → anuncio… → fin
//
// El motor sortea la miniprueba y todos sus parámetros; la vista la ejecuta, mide los toques y envía UNA acción
// { tipo: 'medido', ronda, toques: { id: [ms, …] } }, con los tiempos en milisegundos desde que empezó la prueba.
// Quién queda eliminado, el orden (con las ventajas por edad) y los puntos se deciden aquí.

export const PRUEBAS = ['semaforo', 'cuenta', 'intruso', 'machaca', 'suelta', 'verdad']

/** Con 6 jugadores no sale «Suelta a tiempo»: un iPhone no admite 6 dedos a la vez. */
export const MAX_DEDOS = 5

export const DURACION_ANUNCIO = 3000
/** Si la vista no manda nunca lo que ha medido, la prueba se repite en vez de quedarse colgada. */
export const DURACION_MAXIMA = 90_000

/** Cuenta a ciegas: el contador baja desde 5,0 y deja de verse al llegar a 3,0. */
export const CUENTA = { total: 5000, oculto: 2000 }
export const DURACION_MACHACA = 5000

/** Lo que se descuenta del tiempo de reacción, los toques que valen más y el error que cuenta menos. */
export const VENTAJAS = {
  1: { menos: 250, porToques: 1.6, porError: 0.6 },
  2: { menos: 120, porToques: 1.25, porError: 0.8 },
}

/** Qué clase de dato mide cada prueba. */
export const CLASE = {
  semaforo: 'reaccion', intruso: 'reaccion', verdad: 'reaccion', machaca: 'toques', cuenta: 'error', suelta: 'error',
}

export const GRUPOS = {
  animales: ['🐶', '🐱', '🐰', '🐻', '🐯', '🐮', '🐷', '🐵', '🐔', '🐘', '🐴', '🐠'],
  frutas: ['🍎', '🍌', '🍓', '🍇', '🍉', '🍍', '🍒', '🍐', '🍊', '🍋', '🥝', '🍑'],
  vehiculos: ['🚗', '🚌', '🚒', '🚜', '🚲', '🚂', '✈️', '🚁', '🚀', '⛵', '🛵', '🚚'],
  caras: ['😀', '😂', '😎', '😴', '😮', '😡', '🥳', '😢', '🤔', '😍', '🤪', '🥶'],
}

const DIBUJOS = ['🍎', '⭐', '🐟', '🌸', '🎈', '🐞']

const PUNTOS_POR_PUESTO = [3, 2, 1]

export default {
  id: 'dedos',

  opcionesPorDefecto() {
    return { rondas: 8, ventaja: true }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const base = {
      modo,
      opciones,
      jugadores: jugadores.map(({ id, nivel }) => ({ id, nivel })),
      ronda: 0,
      bolsa: [], // minipruebas que aún no han salido en esta vuelta
      prueba: null,
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }
    return nuevaRonda(base, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'anuncio/listo': return ctx.ahora >= estado.plazo.fin ? empezarPrueba(estado, ctx) : estado
      case 'juego/medido': return medir(estado, accion)
      case 'juego/anular': return ctx.ahora >= estado.plazo.fin ? anunciar(estado, ctx) : estado
      case 'resultado/siguiente':
        return estado.ronda >= estado.opciones.rondas ? { ...estado, fase: 'fin' } : nuevaRonda(estado, ctx)
      default: return estado
    }
  },

  // Todo se juega con el móvil en la mesa. Los parámetros solo viajan mientras se juega la prueba, que es cuando la
  // vista los necesita para ejecutarla.
  vistaDe({ fase, ronda, prueba, params, resultado, puntos, opciones }) {
    return {
      fase,
      ronda,
      rondas: opciones.rondas,
      prueba,
      // En «El intruso» hay que anunciar antes a qué grupo hay que estar atento.
      grupo: params?.grupo ?? null,
      params: fase === 'juego' ? params : null,
      resultado: fase === 'resultado' ? resultado : null,
      puntos,
    }
  },

  aQuienToca: () => null,

  plazo({ fase, plazo }) {
    if (fase === 'anuncio') return { fin: plazo.fin, accion: { tipo: 'listo' } }
    if (fase === 'juego') return { fin: plazo.fin, accion: { tipo: 'anular' } }
    return null
  },

  terminado: (estado) => estado.fase === 'fin',

  puntuaciones: (estado) => estado.puntos,
}

export const pruebasDisponibles = (cuantos) => PRUEBAS.filter((p) => p !== 'suelta' || cuantos <= MAX_DEDOS)

function nuevaRonda(estado, ctx) {
  let bolsa = estado.bolsa
  if (!bolsa.length) {
    bolsa = ctx.azar.barajar(pruebasDisponibles(estado.jugadores.length))
    // Que no salga dos veces seguidas la misma al empezar otra vuelta.
    if (bolsa[0] === estado.prueba) bolsa = [...bolsa.slice(1), bolsa[0]]
  }
  const [prueba, ...resto] = bolsa
  // El grupo de «El intruso» se sortea ya, porque se anuncia antes de jugar.
  const params = prueba === 'intruso' ? { grupo: ctx.azar.elegir(Object.keys(GRUPOS)) } : null
  return anunciar({ ...estado, ronda: estado.ronda + 1, prueba, bolsa: resto, params }, ctx)
}

function anunciar(estado, ctx) {
  const params = estado.prueba === 'intruso' ? { grupo: estado.params.grupo } : null
  return { ...estado, fase: 'anuncio', params, resultado: null, plazo: { fin: ctx.ahora + DURACION_ANUNCIO } }
}

function empezarPrueba(estado, ctx) {
  return {
    ...estado,
    fase: 'juego',
    params: sortear(estado, ctx.azar),
    plazo: { fin: ctx.ahora + DURACION_MAXIMA },
  }
}

const entre = (azar, desde, hasta) => desde + azar.entero(hasta - desde + 1)

/** Los parámetros de la miniprueba de la ronda. */
export function sortear({ prueba, params, jugadores }, azar) {
  switch (prueba) {
    case 'semaforo': return { espera: entre(azar, 2000, 6000) }
    case 'cuenta': return { ...CUENTA }
    case 'intruso': return sortearIntruso(params.grupo, azar)
    case 'machaca': return { total: DURACION_MACHACA }
    case 'suelta': return sortearBarra(azar)
    case 'verdad': return sortearVerdades(jugadores, azar)
    default: return {}
  }
}

/** `secuencia[i]` se ve desde `inicios[i]`; la última es la buena y se queda. */
function sortearIntruso(grupo, azar) {
  const otros = Object.keys(GRUPOS).filter((g) => g !== grupo).flatMap((g) => GRUPOS[g])
  const antes = entre(azar, 2, 7)
  const secuencia = azar.barajar(otros).slice(0, antes)
  secuencia.push(azar.elegir(GRUPOS[grupo]))
  const inicios = [600]
  for (let i = 1; i < secuencia.length; i++) inicios.push(inicios[i - 1] + entre(azar, 850, 1250))
  return { grupo, secuencia, inicios, buena: antes }
}

/** La barra: puntos { t, v } por los que pasa el nivel (de 0 a 1). Rebosa en el último. */
function sortearBarra(azar) {
  const total = entre(azar, 4500, 9000)
  const tramos = entre(azar, 5, 8)
  const pesos = Array.from({ length: tramos }, () => entre(azar, 1, 8))
  const suma = pesos.reduce((a, b) => a + b, 0)
  const curva = [{ t: 0, v: 0 }]
  let acumulado = 0
  pesos.forEach((peso, i) => {
    acumulado += peso
    curva.push({ t: Math.round(total * (i + 1) / tramos), v: acumulado / suma })
  })
  return { total, curva }
}

/** Nivel de la barra en el milisegundo `t`. */
export function nivelDeBarra(curva, t) {
  if (t <= 0) return 0
  for (let i = 1; i < curva.length; i++) {
    const a = curva[i - 1]
    const b = curva[i]
    if (t <= b.t) return a.v + (b.v - a.v) * (t - a.t) / (b.t - a.t)
  }
  return 1
}

/** Un resultado falso cercano al verdadero, nunca negativo. */
function falso(azar, bueno, diferencias) {
  const opciones = diferencias.flatMap((d) => [bueno + d, bueno - d]).filter((n) => n > 0 && n !== bueno)
  return azar.elegir(opciones)
}

/** Una afirmación del nivel: { texto, resultado, cierta, dibujos? }. */
export function afirmacion(nivel, cierta, azar) {
  if (nivel === 1) {
    const n = entre(azar, 1, 5)
    const dibujo = azar.elegir(DIBUJOS)
    const resultado = cierta ? n : falso(azar, n, [1, 2])
    return { dibujos: Array(n).fill(dibujo).join(''), texto: '', resultado, cierta }
  }
  let texto
  let bueno
  let diferencias
  if (nivel === 2) {
    const suma = azar.entero(2) === 0
    const a = suma ? entre(azar, 2, 10) : entre(azar, 7, 18)
    const b = suma ? entre(azar, 2, 10) : entre(azar, 2, 6)
    texto = `${a} ${suma ? '+' : '−'} ${b}`
    bueno = suma ? a + b : a - b
    diferencias = [1, 2, 3]
  } else if (nivel === 3) {
    const a = entre(azar, 3, 9)
    const b = entre(azar, 3, 9)
    texto = `${a} × ${b}`
    bueno = a * b
    diferencias = [2, a, b]
  } else {
    const a = entre(azar, 12, 29)
    const b = entre(azar, 3, 9)
    texto = `${a} × ${b}`
    bueno = a * b
    diferencias = [2, 10, b]
  }
  return { texto, resultado: cierta ? bueno : falso(azar, bueno, diferencias), cierta }
}

/** Todas las zonas cambian a la vez; en `inicios[buena]` todas pasan a ser verdad y ya no cambian. */
function sortearVerdades(jugadores, azar) {
  const buena = entre(azar, 2, 5)
  const inicios = [500]
  for (let i = 1; i <= buena; i++) inicios.push(inicios[i - 1] + entre(azar, 1900, 2800))
  const zonas = {}
  for (const { id, nivel } of jugadores) {
    const lista = []
    for (let i = 0; i <= buena; i++) {
      let nueva
      do nueva = afirmacion(nivel, i === buena, azar)
      while (i > 0 && mismaFrase(nueva, lista[i - 1]))
      lista.push(nueva)
    }
    zonas[id] = lista
  }
  return { inicios, buena, zonas }
}

const mismaFrase = (a, b) => a.texto === b.texto && a.dibujos === b.dibujos && a.resultado === b.resultado

/** El instante en que hay que tocar en las pruebas de reacción. */
export function instanteBueno(prueba, params) {
  return prueba === 'semaforo' ? params.espera : params.inicios[params.buena]
}

/** A centésimas, que es como se enseñan: dos tiempos que se ven iguales tienen que empatar. */
const centesimas = (ms) => Math.round(ms / 10) * 10

/** Lo que ha hecho un jugador, a partir de sus tiempos. */
export function juzgar(prueba, params, tiempos) {
  const primero = tiempos[0]
  switch (CLASE[prueba]) {
    case 'reaccion': {
      if (primero === undefined) return { estado: 'sin', dato: null }
      const bueno = instanteBueno(prueba, params)
      return primero < bueno ? { estado: 'antes', dato: null } : { estado: 'ok', dato: centesimas(primero - bueno) }
    }
    case 'toques': {
      const n = tiempos.filter((t) => t <= params.total).length
      return n ? { estado: 'ok', dato: n } : { estado: 'sin', dato: 0 }
    }
    default: {
      if (prueba === 'cuenta') {
        return primero === undefined
          ? { estado: 'sin', dato: null }
          : { estado: 'ok', dato: centesimas(Math.abs(primero - params.total)) }
      }
      // Suelta a tiempo: el tiempo es el del momento de soltar. Sin él, o después de rebosar, fuera.
      return primero === undefined || primero >= params.total
        ? { estado: 'rebosa', dato: null }
        : { estado: 'ok', dato: centesimas(params.total - primero) }
    }
  }
}

/** El dato con la ventaja por edad: { valor, ventaja }, donde `ventaja` es null o lo que se ha aplicado. */
export function conVentaja(clase, dato, nivel, activa) {
  const v = activa ? VENTAJAS[nivel] : undefined
  if (!v) return { valor: dato, ventaja: null }
  if (clase === 'reaccion') return { valor: dato - v.menos, ventaja: v.menos }
  // Dos decimales, para que 1,6 × 5 toques empate con 8 de verdad.
  if (clase === 'toques') return { valor: Math.round(dato * v.porToques * 100) / 100, ventaja: v.porToques }
  return { valor: Math.round(dato * v.porError * 100) / 100, ventaja: v.porError }
}

/** Los tiempos que manda la vista, sin fiarse: solo números de 0 en adelante, en orden. */
function limpiar(lista) {
  return Array.isArray(lista) ? lista.filter((t) => Number.isFinite(t) && t >= 0).sort((a, b) => a - b) : []
}

function medir(estado, accion) {
  const { toques, ronda } = accion
  if (ronda !== estado.ronda || !toques || typeof toques !== 'object' || Array.isArray(toques)) return estado
  const { prueba, params, opciones } = estado
  const clase = CLASE[prueba]
  const filas = estado.jugadores.map(({ id, nivel }) => {
    const hecho = juzgar(prueba, params, limpiar(Object.hasOwn(toques, id) ? toques[id] : []))
    const { valor, ventaja } = hecho.estado === 'ok'
      ? conVentaja(clase, hecho.dato, nivel, opciones.ventaja)
      : { valor: null, ventaja: null }
    return { id, ...hecho, valor, ventaja, puesto: null, puntos: 0 }
  })

  // En los toques gana el valor más alto; en los tiempos y los errores, el más bajo. Los empates comparten puesto.
  const signo = clase === 'toques' ? -1 : 1
  const clasificadas = filas.filter((f) => f.estado === 'ok').sort((a, b) => signo * (a.valor - b.valor))
  clasificadas.forEach((fila, i) => {
    const anterior = clasificadas[i - 1]
    fila.puesto = anterior && anterior.valor === fila.valor ? anterior.puesto : i + 1
    fila.puntos = PUNTOS_POR_PUESTO[fila.puesto - 1] ?? 0
  })
  const ordenadas = [...clasificadas, ...filas.filter((f) => f.estado !== 'ok')]

  const puntos = { ...estado.puntos }
  for (const f of ordenadas) puntos[f.id] += f.puntos
  return {
    ...estado,
    fase: 'resultado',
    puntos,
    plazo: null,
    resultado: { prueba, clase, filas: ordenadas, ganadores: clasificadas.filter((f) => f.puesto === 1).map((f) => f.id) },
  }
}
