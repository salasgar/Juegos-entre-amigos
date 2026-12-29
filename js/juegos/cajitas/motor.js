// Cajitas: motor (lógica pura). Contrato en GUIA-JUEGO.md.
//
// Un tablero de puntos. Las rayas horizontales se numeran h = fila × columnas + columna (filas + 1 filas de ellas) y las
// verticales v = fila × (columnas + 1) + columna. Una raya se nombra con su letra y su número: 'h3', 'v0'.
// Fases: turno → … → final → fin
export const TABLEROS = { pequeno: [3, 3], mediano: [4, 4], grande: [5, 5] } // [columnas, filas]

export default {
  id: 'cajitas',

  opcionesPorDefecto({ jugadores }) {
    return { tablero: jugadores.length > 3 ? 'grande' : 'mediano' }
  },

  crear({ jugadores, opciones, modo }, ctx) {
    const ids = jugadores.map((j) => j.id)
    const [columnas, filas] = TABLEROS[opciones.tablero] ?? TABLEROS.mediano
    return {
      modo,
      ids,
      columnas,
      filas,
      fase: 'turno',
      turno: ctx.azar.entero(ids.length),
      rayas: {}, // { h3: de quién }
      cajas: Array(columnas * filas).fill(null), // de quién es cada una
      ultima: null,
      puntos: Object.fromEntries(ids.map((id) => [id, 0])),
    }
  },

  aplicar(estado, accion) {
    switch (`${estado.fase}/${accion.tipo}`) {
      case 'turno/raya': return poner(estado, accion.raya)
      case 'final/seguir': return { ...estado, fase: 'fin' }
      default: return estado
    }
  },

  // Todo está a la vista: no hay secretos.
  vistaDe({ fase, ids, turno, columnas, filas, rayas, cajas, ultima, puntos }) {
    return { fase, quien: ids[turno], columnas, filas, rayas, cajas, ultima, puntos }
  },

  aQuienToca: () => null,
  plazo: () => null,
  terminado: (estado) => estado.fase === 'fin',
  puntuaciones: (estado) => estado.puntos,
  unidad: () => ['cajita', 'cajitas'],
}

/** Las cuatro rayas de la caja `i`: arriba, abajo, izquierda y derecha. */
export function rayasDe(i, columnas) {
  const f = Math.floor(i / columnas)
  const c = i % columnas
  return [`h${i}`, `h${i + columnas}`, `v${f * (columnas + 1) + c}`, `v${f * (columnas + 1) + c + 1}`]
}

function existe(raya, { columnas, filas }) {
  const m = /^([hv])(\d{1,3})$/.exec(typeof raya === 'string' ? raya : '')
  return Boolean(m) && String(Number(m[2])) === m[2] && Number(m[2]) < (m[1] === 'h' ? columnas * (filas + 1) : (columnas + 1) * filas)
}

function poner(estado, raya) {
  if (!existe(raya, estado) || raya in estado.rayas) return estado
  const quien = estado.ids[estado.turno]
  const rayas = { ...estado.rayas, [raya]: quien }
  const cajas = estado.cajas.map((de, i) => de ?? (rayasDe(i, estado.columnas).every((r) => r in rayas) ? quien : null))
  const cerradas = cajas.filter((de, i) => de !== estado.cajas[i]).length
  return {
    ...estado,
    rayas,
    cajas,
    ultima: raya,
    puntos: { ...estado.puntos, [quien]: estado.puntos[quien] + cerradas },
    turno: cerradas ? estado.turno : (estado.turno + 1) % estado.ids.length,
    fase: cajas.every(Boolean) ? 'final' : 'turno',
  }
}
