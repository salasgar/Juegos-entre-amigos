// Noche de lobos: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Fases: noche (cada uno, su tarea) → amanecer → debate → voto → expulsion → noche… → final (se ven los papeles) → fin
// De noche TODOS eligen a alguien y luego confirman, también quien no tiene papel: en mesa no se puede notar quién es quién.
// En sala, «noche» y «voto» son simultáneas. En mesa se vota señalando con el dedo y se apunta el resultado.
export const lobosPara = (n) => (n >= 10 ? 3 : n >= 7 ? 2 : 1)

export default {
  id: 'lobos',

  opcionesPorDefecto() {
    return { debate: 3 }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const lobos = lobosPara(ids.length)
    const papeles = ctx.azar.barajar(ids.map((_, i) => (i < lobos ? 'lobo' : i === lobos ? 'vidente' : i === lobos + 1 ? 'guardia' : 'pueblo')))
    return aNoche({
      modo,
      ids,
      papeles: Object.fromEntries(ids.map((id, i) => [id, papeles[i]])),
      vivos: ids,
      noche: 0,
      minutos: [0, 2, 3, 5].includes(opciones.debate) ? opciones.debate : 3,
      protegido: null, // a quién protegió la guardia la noche anterior
      vistos: [], // lo que ha descubierto la vidente: [{ id, lobo }]
      salidas: [], // quién se ha ido, por orden: [{ id, de: 'noche' | 'dia' }]
      ganan: null, // 'lobos' | 'pueblo'
      plazo: null,
    })
  },

  aplicar(estado, accion, ctx) {
    const manda = accion.anfitrion === true
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'noche/elegir': return elegir(estado, accion.de, accion.id)
      case 'noche/listo': return estarListo(estado, accion.de, ctx)
      case 'noche/forzar': return manda ? amanecer(estado, ctx) : estado
      case 'amanecer/seguir': return manda ? (estado.ganan ? { ...estado, fase: 'final' } : aDebate(estado, ctx)) : estado
      case 'debate/votar': return manda ? aVoto(estado) : estado
      case 'debate/tiempo': return estado.plazo && ctx.ahora >= estado.plazo.fin ? aVoto(estado) : estado
      case 'voto/votar': return votar(estado, accion.de, accion.id)
      case 'voto/forzar': return manda && estado.modo === 'sala' ? contar(estado) : estado
      case 'voto/echar': return manda && estado.modo === 'mesa' && (accion.id === null || estado.vivos.includes(accion.id)) ? echar(estado, accion.id) : estado
      case 'expulsion/seguir': return manda ? (estado.ganan ? { ...estado, fase: 'final' } : aNoche(estado)) : estado
      case 'final/seguir': return manda ? { ...estado, fase: 'fin' } : estado
      default: return estado
    }
  },

  vistaDe(estado, id) {
    const { fase, noche, ids, vivos, papeles, salidas, plazo } = estado
    const vista = {
      fase,
      noche,
      vivos,
      lobos: lobosPara(ids.length),
      fuera: salidas.map((s) => ({ ...s, papel: papeles[s.id] })), // al salir se descubre el papel
      papel: papeles[id] ?? null,
      // Los lobos se conocen.
      manada: papeles[id] === 'lobo' ? ids.filter((x) => papeles[x] === 'lobo') : [],
    }
    if (fase === 'noche') {
      const elegido = estado.elegidos[id] ?? null
      return {
        ...vista,
        tarea: vivos.includes(id) ? tareaDe(estado, id) : null,
        prohibidos: vivos.includes(id) ? vivos.filter((x) => !sePuede(estado, id, x)) : [],
        elegido,
        // Lo de los otros lobos, para ponerse de acuerdo sin hablar.
        manadaElige: tareaDe(estado, id) === 'asustar' ? vista.manada.filter((x) => x !== id && x in estado.elegidos).map((x) => ({ de: x, a: estado.elegidos[x] })) : [],
        esLobo: papeles[id] === 'vidente' && elegido ? papeles[elegido] === 'lobo' : null,
        vistos: papeles[id] === 'vidente' ? estado.vistos : [],
        listos: estado.listos,
      }
    }
    if (fase === 'amanecer' || fase === 'expulsion') return { ...vista, sale: estado.sale, votos: fase === 'expulsion' ? estado.votos : null }
    if (fase === 'debate') return { ...vista, plazo, vistos: papeles[id] === 'vidente' ? estado.vistos : [] }
    if (fase === 'voto') return { ...vista, listos: vivos.filter((x) => x in estado.votos), mio: estado.votos[id] ?? null }
    return { ...vista, ganan: estado.ganan, papeles }
  },

  aQuienToca(estado) {
    const id = estado.fase === 'noche' && estado.vivos.find((x) => !estado.listos.includes(x))
    return id ? { id, privado: true } : null
  },

  plazo: ({ fase, plazo }) => (fase === 'debate' && plazo ? { fin: plazo.fin, accion: { tipo: 'tiempo' } } : null),
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: ({ ids, papeles, ganan }) => Object.fromEntries(ids.map((id) => [id, (papeles[id] === 'lobo') === (ganan === 'lobos') ? 1 : 0])),
}

/** Qué hace esta noche: 'asustar', 'mirar', 'proteger' o, si no tiene nada que hacer, 'sospechar'. */
function tareaDe({ papeles, noche }, id) {
  if (papeles[id] === 'vidente') return 'mirar'
  if (noche > 1 && papeles[id] === 'lobo') return 'asustar'
  if (noche > 1 && papeles[id] === 'guardia') return 'proteger'
  return 'sospechar'
}

function sePuede(estado, de, a) {
  if (!estado.vivos.includes(a)) return false
  const tarea = tareaDe(estado, de)
  if (tarea === 'proteger') return a !== estado.protegido // a sí misma, sí
  if (tarea === 'asustar') return estado.papeles[a] !== 'lobo'
  return a !== de
}

const aNoche = (estado) => ({ ...estado, fase: 'noche', noche: estado.noche + 1, elegidos: {}, listos: [], votos: {}, sale: null, plazo: null })

function elegir(estado, de, a) {
  if (!estado.vivos.includes(de) || estado.listos.includes(de) || de in estado.elegidos || !sePuede(estado, de, a)) return estado
  return { ...estado, elegidos: { ...estado.elegidos, [de]: a } }
}

function estarListo(estado, de, ctx) {
  if (!(de in estado.elegidos) || estado.listos.includes(de)) return estado
  const nuevo = { ...estado, listos: [...estado.listos, de] }
  return estado.vivos.every((id) => nuevo.listos.includes(id)) ? amanecer(nuevo, ctx) : nuevo
}

function amanecer(estado, ctx) {
  const { elegidos } = estado
  const de = (tarea) => Object.keys(elegidos).filter((id) => tareaDe(estado, id) === tarea)
  const [guardia] = de('proteger')
  const protegido = guardia ? elegidos[guardia] : null
  // Si se sigue sin esperar y ningún lobo ha elegido, se elige por ellos: así siempre avanza, aunque se apague un móvil.
  const deLobos = de('asustar').map((id) => elegidos[id])
  const asustado = masVotado(deLobos.length || estado.noche === 1 ? deLobos : estado.vivos.filter((id) => estado.papeles[id] !== 'lobo'), ctx)
  const vistos = [...estado.vistos, ...de('mirar').map((id) => ({ id: elegidos[id], lobo: estado.papeles[elegidos[id]] === 'lobo' }))]
  return salir({ ...estado, fase: 'amanecer', protegido, vistos }, asustado === protegido ? null : asustado, 'noche')
}

/** El más repetido de la lista; si hay empate, uno de ellos al azar (los lobos no se han puesto de acuerdo). */
function masVotado(lista, ctx) {
  if (!lista.length) return null
  const veces = (x) => lista.filter((y) => y === x).length
  const maximo = Math.max(...lista.map(veces))
  return ctx.azar.elegir([...new Set(lista)].filter((x) => veces(x) === maximo))
}

function salir(estado, id, de) {
  if (id === null) return { ...estado, sale: null }
  const vivos = estado.vivos.filter((x) => x !== id)
  const lobos = vivos.filter((x) => estado.papeles[x] === 'lobo').length
  const ganan = lobos === 0 ? 'pueblo' : lobos * 2 >= vivos.length ? 'lobos' : null
  return { ...estado, vivos, sale: id, salidas: [...estado.salidas, { id, de }], ganan }
}

function aDebate(estado, ctx) {
  const total = estado.minutos * 60_000
  return { ...estado, fase: 'debate', plazo: total ? { fin: ctx.ahora + total, total } : null }
}

const aVoto = (estado) => ({ ...estado, fase: 'voto', votos: {}, plazo: null })

/** `a` es un id o 'nadie'. */
function votar(estado, de, a) {
  if (estado.modo !== 'sala' || !estado.vivos.includes(de) || de in estado.votos || a === de) return estado
  if (a !== 'nadie' && !estado.vivos.includes(a)) return estado
  const nuevo = { ...estado, votos: { ...estado.votos, [de]: a } }
  return estado.vivos.every((id) => id in nuevo.votos) ? contar(nuevo) : nuevo
}

function contar(estado) {
  const votos = Object.values(estado.votos)
  const veces = (x) => votos.filter((y) => y === x).length
  const maximo = Math.max(0, ...votos.map(veces))
  const primeros = [...new Set(votos)].filter((x) => veces(x) === maximo)
  return echar(estado, primeros.length === 1 && primeros[0] !== 'nadie' ? primeros[0] : null)
}

const echar = (estado, id) => salir({ ...estado, fase: 'expulsion' }, id, 'dia')
