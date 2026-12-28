// La Cifra: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases de cada ronda: (en mesa, preparar →) juego → soluciones; al acabar la última ronda, fin.
// En sala juegan todos a la vez, cada uno con su reto y su tiempo; en mesa, por turnos.
//
// Un «paso» es { a, op, b }: a y b son números de ficha. Las fichas del reto son la 0, la 1…; el resultado del paso k
// es la ficha n + k (n = cuántas fichas tenía el reto).

export const OPERACIONES = ['+', '-', '*', '/']
export const SIGNOS = { '+': '+', '-': '−', '*': '×', '/': '÷' }

export const POR_NIVEL = {
  1: { operaciones: ['+'], tiempo: 60_000, min: 4, max: 10, pasos: [1, 2], cerca: [[1, 5]] },
  2: { operaciones: ['+', '-', '*'], tiempo: 75_000, min: 10, max: 60, pasos: [2, 3], cerca: [[1, 7], [2, 5], [5, 2]] },
  3: { operaciones: OPERACIONES, tiempo: 90_000, min: 50, max: 300, pasos: [3, 4], cerca: [[3, 7], [6, 5], [15, 2]] },
  4: { operaciones: OPERACIONES, tiempo: 90_000, min: 100, max: 999, pasos: [3, 4], cerca: [[5, 7], [10, 5], [25, 2]] },
}

const PREMIO_ORDEN = [3, 2, 1]

/** El resultado de una operación, o null si no vale: solo salen enteros positivos. */
export function operar(x, op, y) {
  const r = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '/' ? x / y : null
  return Number.isSafeInteger(r) && r > 0 ? r : null
}

/**
 * Aplica los pasos a las fichas. Devuelve { fichas: [{ id, valor }] (las que quedan), hechos: [{ id, x, op, y, valor, a, b }] }
 * o null si algo no vale (ficha usada dos veces o que no existe, operación no permitida, resultado no entero positivo).
 */
export function evaluar(fichas, pasos, operaciones = OPERACIONES) {
  if (!Array.isArray(pasos) || pasos.length >= fichas.length) return null
  const quedan = new Map(fichas.map((valor, id) => [id, valor]))
  const hechos = []
  for (const [k, paso] of pasos.entries()) {
    const { a, op, b } = paso ?? {}
    if (a === b || !quedan.has(a) || !quedan.has(b) || !operaciones.includes(op)) return null
    const x = quedan.get(a)
    const y = quedan.get(b)
    const valor = operar(x, op, y)
    if (valor === null) return null
    const id = fichas.length + k
    quedan.delete(a)
    quedan.delete(b)
    quedan.set(id, valor)
    hechos.push({ id, a, b, x, op, y, valor })
  }
  return { fichas: [...quedan].map(([id, valor]) => ({ id, valor })), hechos }
}

/** Las cuentas («7 × 8 = 56») que hacen falta para llegar a la ficha `id`; las demás no salen. */
export function cuentas(fichas, pasos, id) {
  const hechos = evaluar(fichas, pasos)?.hechos ?? []
  const hacenFalta = new Set([id])
  return [...hechos].reverse().filter((h) => {
    if (!hacenFalta.has(h.id)) return false
    hacenFalta.add(h.a)
    hacenFalta.add(h.b)
    return true
  }).reverse().map((h) => `${h.x} ${SIGNOS[h.op]} ${h.y} = ${h.valor}`)
}

/** Busca por fuerza bruta unos pasos que den el objetivo, o null. Para las pruebas. */
export function resolver(fichas, objetivo, operaciones = OPERACIONES) {
  const vistos = new Set()
  const buscar = (lista, siguiente) => {
    if (lista.some((f) => f.valor === objetivo)) return []
    const clave = lista.map((f) => f.valor).sort((p, q) => p - q).join()
    if (vistos.has(clave)) return null
    vistos.add(clave)
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        const [a, b] = lista[i].valor >= lista[j].valor ? [lista[i], lista[j]] : [lista[j], lista[i]]
        const resto = lista.filter((_, k) => k !== i && k !== j)
        for (const op of operaciones) {
          const valor = operar(a.valor, op, b.valor)
          if (valor === null) continue
          const mas = buscar([...resto, { id: siguiente, valor }], siguiente + 1)
          if (mas) return [{ a: a.id, op, b: b.id }, ...mas]
        }
      }
    }
    return null
  }
  return buscar(fichas.map((valor, id) => ({ id, valor })), fichas.length)
}

function sacarFichas(nivel, azar) {
  const pequenas = (cuantas, hasta) => Array.from({ length: cuantas }, () => 1 + azar.entero(hasta))
  if (nivel === 1) return pequenas(5, 5)
  if (nivel === 2) return pequenas(4, 10)
  if (nivel === 3) return [...pequenas(4, 10), azar.elegir([25, 50])]
  return [...pequenas(4, 10), ...azar.barajar([25, 50, 75, 100]).slice(0, 2)]
}

/** Un intento de combinar `cuantos + 1` fichas en un solo número, usando todas las cuentas. */
function construir(fichas, cuantos, operaciones, azar) {
  let libres = azar.barajar(fichas.map((valor, id) => ({ id, valor }))).slice(0, cuantos + 1)
  const pasos = []
  while (libres.length > 1) {
    const [p, q, ...resto] = azar.barajar(libres)
    const [a, b] = p.valor >= q.valor ? [p, q] : [q, p]
    const op = azar.elegir(operaciones)
    const valor = operar(a.valor, op, b.valor)
    // Multiplicar o dividir por 1 no hace nada: no sirve de solución de ejemplo.
    if (valor === null || ((op === '*' || op === '/') && b.valor === 1)) return null
    libres = [...resto, { id: fichas.length + pasos.length, valor }]
    pasos.push({ a: a.id, op, b: b.id })
  }
  return { objetivo: libres[0].valor, pasos }
}

/** Un reto del nivel, con una solución garantizada. */
export function generar(nivel, azar) {
  const { operaciones, min, max, pasos: [desde, hasta] } = POR_NIVEL[nivel]
  for (;;) {
    const fichas = sacarFichas(nivel, azar)
    for (let intento = 0; intento < 30; intento++) {
      const hecho = construir(fichas, desde + azar.entero(hasta - desde + 1), operaciones, azar)
      if (hecho && hecho.objetivo >= min && hecho.objetivo <= max && !fichas.includes(hecho.objetivo)) {
        return { fichas, objetivo: hecho.objetivo, solucion: hecho.pasos }
      }
    }
  }
}

/** Los puntos por quedarse a `distancia` del objetivo (sin el premio por orden). */
export function puntosPorCercania(nivel, distancia) {
  if (distancia === 0) return 10
  return POR_NIVEL[nivel].cerca.find(([hasta]) => distancia <= hasta)?.[1] ?? 0
}

export default {
  id: 'cifra',

  opcionesPorDefecto({ jugadores = [], modo } = {}) {
    return { rondas: modo === 'mesa' && jugadores.length >= 5 ? 3 : 5 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    return nuevaRonda({
      modo,
      opciones,
      ids: jugadores.map((j) => j.id),
      niveles: Object.fromEntries(jugadores.map((j) => [j.id, j.nivel])),
      ronda: 0,
      puntos: Object.fromEntries(jugadores.map((j) => [j.id, 0])),
    }, ctx)
  },

  aplicar(estado, accion, ctx) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'preparar/comenzar': return accion.de === estado.ids[estado.turno] ? empezarTurno(estado, ctx) : estado
      case 'juego/avanzar': return avanzar(estado, accion.de, accion.pasos, ctx)
      case 'juego/plantarse': return juega(estado, accion.de) ? entregar(estado, accion.de, ctx.ahora) : estado
      case 'juego/tiempo': return vencidos(estado, ctx)
      case 'juego/forzar': return accion.anfitrion && estado.modo === 'sala' ? forzar(estado) : estado
      case 'soluciones/seguir': return accion.anfitrion ? siguienteRonda(estado, ctx) : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, ronda, ids, puntos, retos, entregas } = estado
    const vista = { fase, ronda, rondas: estado.opciones.rondas, puntos }
    if (fase === 'soluciones' || fase === 'fin') {
      return {
        ...vista,
        resultados: ids.map((x) => {
          const { fichas, objetivo, solucion } = retos[x]
          const { valor, ficha, pasos } = entregas[x]
          return {
            id: x,
            nivel: estado.niveles[x],
            fichas,
            objetivo,
            valor,
            suyas: cuentas(fichas, pasos, ficha),
            solucion: cuentas(fichas, solucion, fichas.length + solucion.length - 1),
            ...estado.premios[x],
          }
        }),
      }
    }
    // Hasta las soluciones, cada uno ve solo su reto; de los demás, quién ha entregado ya.
    const listos = ids.filter((x) => x in entregas)
    if (estado.modo === 'mesa') {
      const turno = ids[estado.turno]
      const anterior = ids[estado.turno - 1]
      Object.assign(vista, {
        turno,
        anterior: fase === 'preparar' && anterior ? { id: anterior, ...resumen(estado, anterior) } : null,
      })
    }
    if (fase === 'preparar' || !ids.includes(id) || (estado.modo === 'mesa' && id !== vista.turno)) return { ...vista, listos }
    const { fichas, objetivo } = retos[id]
    const { pasos, mejor } = estado.mesas[id]
    return {
      ...vista,
      listos,
      reto: { nivel: estado.niveles[id], fichas, objetivo },
      pasos,
      mejor: mejor.valor,
      fin: estado.fines[id],
      total: POR_NIVEL[estado.niveles[id]].tiempo,
      entrega: id in entregas ? resumen(estado, id) : null,
    }
  },

  aQuienToca(estado) {
    const { fase, ids, turno } = estado
    return fase === 'preparar' || fase === 'juego' ? { id: ids[turno], privado: false } : null
  },

  /** El primer tiempo que se acaba de los que faltan por entregar. */
  plazo(estado) {
    if (estado.fase !== 'juego') return null
    const fines = Object.entries(estado.fines).filter(([id]) => !(id in estado.entregas)).map(([, fin]) => fin)
    return fines.length ? { fin: Math.min(...fines), accion: { tipo: 'tiempo' } } : null
  },

  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
}

const resumen = ({ retos, entregas }, id) => ({ valor: entregas[id].valor, objetivo: retos[id].objetivo })

function nuevaRonda(estado, ctx) {
  const retos = Object.fromEntries(estado.ids.map((id) => [id, generar(estado.niveles[id], ctx.azar)]))
  // En la mesa de cada uno: sus cuentas de ahora y lo más cerca que ha estado (al principio, una de sus fichas).
  const mesas = Object.fromEntries(estado.ids.map((id) => {
    const { fichas, objetivo } = retos[id]
    let ficha = 0
    fichas.forEach((v, i) => { if (Math.abs(v - objetivo) < Math.abs(fichas[ficha] - objetivo)) ficha = i })
    return [id, { pasos: [], mejor: { valor: fichas[ficha], ficha, pasos: [] } }]
  }))
  const nuevo = { ...estado, ronda: estado.ronda + 1, turno: 0, retos, mesas, entregas: {}, premios: {}, fines: {} }
  if (estado.modo === 'mesa') return { ...nuevo, fase: 'preparar' }
  return { ...nuevo, fase: 'juego', fines: Object.fromEntries(estado.ids.map((id) => [id, finDe(estado, id, ctx)])) }
}

const finDe = (estado, id, ctx) => ctx.ahora + POR_NIVEL[estado.niveles[id]].tiempo

function empezarTurno(estado, ctx) {
  const id = estado.ids[estado.turno]
  return { ...estado, fase: 'juego', fines: { ...estado.fines, [id]: finDe(estado, id, ctx) } }
}

/** ¿Está jugando su reto ahora mismo? */
function juega(estado, id) {
  if (!estado.ids.includes(id) || id in estado.entregas) return false
  return estado.modo === 'sala' || id === estado.ids[estado.turno]
}

/** La vista manda todas sus cuentas cada vez; aquí se comprueban y se apunta lo más cerca que ha estado. */
function avanzar(estado, id, pasos, ctx) {
  if (!juega(estado, id) || ctx.ahora > estado.fines[id]) return estado
  const { fichas, objetivo } = estado.retos[id]
  const hecho = evaluar(fichas, pasos, POR_NIVEL[estado.niveles[id]].operaciones)
  if (!hecho) return estado
  const limpios = pasos.map(({ a, op, b }) => ({ a, op, b }))
  let { mejor } = estado.mesas[id]
  for (const [k, h] of hecho.hechos.entries()) {
    if (Math.abs(h.valor - objetivo) < Math.abs(mejor.valor - objetivo)) mejor = { valor: h.valor, ficha: h.id, pasos: limpios.slice(0, k + 1) }
  }
  if (mejor === estado.mesas[id].mejor && JSON.stringify(limpios) === JSON.stringify(estado.mesas[id].pasos)) return estado
  const nuevo = { ...estado, mesas: { ...estado.mesas, [id]: { pasos: limpios, mejor } } }
  return mejor.valor === objetivo ? entregar(nuevo, id, ctx.ahora) : nuevo
}

/** Lo entregado: lo más cerca que ha estado, y qué parte de su tiempo ha gastado. */
function apuntar(estado, id, frac) {
  return { ...estado, entregas: { ...estado.entregas, [id]: { ...estado.mesas[id].mejor, frac } } }
}

function entregar(estado, id, ahora) {
  const total = POR_NIVEL[estado.niveles[id]].tiempo
  const frac = Math.min(1, Math.max(0, (total - (estado.fines[id] - ahora)) / total))
  return seguirSiFalta(apuntar(estado, id, frac))
}

function seguirSiFalta(estado) {
  if (estado.ids.every((id) => id in estado.entregas)) return aSoluciones(estado)
  if (estado.modo === 'mesa') return { ...estado, fase: 'preparar', turno: estado.turno + 1 }
  return estado
}

function vencidos(estado, ctx) {
  const fuera = estado.ids.filter((id) => juega(estado, id) && ctx.ahora >= estado.fines[id])
  return fuera.length ? seguirSiFalta(fuera.reduce((e, id) => apuntar(e, id, 1), estado)) : estado
}

const forzar = (estado) => aSoluciones(estado.ids.filter((id) => !(id in estado.entregas)).reduce((e, id) => apuntar(e, id, 1), estado))

function aSoluciones(estado) {
  const distancia = (id) => Math.abs(estado.entregas[id].valor - estado.retos[id].objetivo)
  const exactos = estado.ids.filter((id) => distancia(id) === 0)
  const premios = {}
  const puntos = { ...estado.puntos }
  for (const id of estado.ids) {
    const base = puntosPorCercania(estado.niveles[id], distancia(id))
    const antes = exactos.filter((x) => estado.entregas[x].frac < estado.entregas[id].frac).length
    const extra = distancia(id) === 0 ? PREMIO_ORDEN[antes] ?? 0 : 0
    premios[id] = { base, extra }
    puntos[id] += base + extra
  }
  return { ...estado, fase: 'soluciones', premios, puntos }
}

function siguienteRonda(estado, ctx) {
  if (estado.ronda >= estado.opciones.rondas) return { ...estado, fase: 'fin' }
  return nuevaRonda(estado, ctx)
}
