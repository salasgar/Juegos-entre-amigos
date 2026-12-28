// El anfitrión de una sala: en su móvil corre el motor, con el mismo contrato que en la mesa. Recoge las acciones de
// todos, las aplica y manda a cada jugador su vista. No pinta nada: la pantalla del anfitrión es un cliente más.
import { borrar, guardar, leer } from '../nucleo/almacen.js'
import { sumarALaVelada } from '../nucleo/clasificacion.js'
import { crearContexto } from '../nucleo/contexto.js'
import { paraMotor } from '../nucleo/jugadores.js'
import { crearTemporizador } from '../nucleo/temporizador.js'
import { arreglarRepetidos, leerJSON, listaDeJugadores, rutaDeSala } from './sala.js'

const ESTADO_PEQUENO = 20_000 // letras: hasta aquí, la copia del estado que va por la red se actualiza en cada acción
const VISTA_MAXIMA = 200_000 // letras: lo que admiten las reglas de Firebase para una vista
const REINTENTOS = 5 // si la red rechaza un cambio, se vuelve a mandar todo, esperando cada vez un poco más
const RECORDADAS = 30

const deFabrica = () => ({
  n: 0, // cuenta los cambios: entre dos copias, vale la de n mayor
  p: 0, // número de partida: lo que llegue de otra no cuenta
  fase: 'vestibulo',
  juego: null,
  opciones: {},
  jugadores: [], // los de la partida en marcha o recién terminada
  estado: null, // el del motor
  resultado: null, // { puntuaciones, unidad }
  velada: { partidas: 0, copas: {} },
  hechas: [], // claves de las últimas acciones atendidas
})

/** La copia que se queda en este móvil, solo de la última sala. */
const copiaLocal = {
  leer: (codigo) => { const c = leer('anfitrion'); return c?.codigo === codigo ? c.e : null },
  guardar: (codigo, e) => guardar('anfitrion', { codigo, e }),
  borrar: () => borrar('anfitrion'),
}

/**
 * Pone en marcha una sala que ya existe (o la retoma donde estaba, si se ha recargado la página).
 * @param cargarMotor async (id) → el motor de ese juego, o null
 */
export async function crearAnfitrion({
  transporte, codigo, uid, cargarMotor, copia = copiaLocal, contexto = crearContexto({ hora: transporte.horaServidor }), reintentoMs = 3000,
}) {
  const base = rutaDeSala(codigo)
  const temporizador = crearTemporizador(transporte.horaServidor)
  const enviado = {} // ruta → último texto mandado, para no repetir
  const bajas = []
  let presentes = []
  let parado = false
  let fallos = 0
  let reintento = null

  let e = await recuperar()
  let motor = e.juego ? await cargarMotor(e.juego) : null
  if (!motor && e.juego) e = { ...e, fase: 'vestibulo', juego: null, estado: null }

  async function recuperar() {
    const remota = leerJSON(await transporte.leer(`${base}/anfitrion/estado`))
    const local = copia.leer(codigo)
    const mejor = (local?.n ?? -1) >= (remota?.n ?? -1) ? local : remota
    return { ...deFabrica(), ...mejor }
  }

  // ── Lo que se manda ──

  /** Lo que puede saber todo el mundo. */
  function publico() {
    const { fase, p, juego, opciones, jugadores, resultado, velada } = e
    return { fase, p, juego, opciones, jugadores: fase === 'vestibulo' ? [] : jugadores, resultado, velada }
  }

  /** Cambia el estado y manda, de una sola vez, lo que haya cambiado para alguien. `extra`: más rutas que escribir. */
  function cambiar(parcial, extra = {}) {
    e = { ...e, ...parcial, n: e.n + 1 }
    const cambios = { ...extra }
    const poner = (ruta, texto, valor = texto) => {
      if (enviado[ruta] === texto) return
      enviado[ruta] = texto
      cambios[ruta] = valor
    }
    poner('publico', JSON.stringify(publico()))
    poner('meta/fase', e.fase)
    poner('meta/juego', e.juego)
    if (e.fase === 'partida') {
      for (const { id } of e.jugadores) {
        const v = vistaDe(id)
        if (v && v.length > VISTA_MAXIMA) console.error(`El motor «${e.juego}» da una vista de ${v.length} letras: no cabe y no se manda`)
        else if (v) poner(`vistas/${id}`, `${e.p}${v}`, { v, p: e.p, n: e.n, t: transporte.horaServidor() })
      }
    } else {
      for (const ruta of Object.keys(enviado)) if (ruta.startsWith('vistas/')) poner(ruta, null)
    }
    const texto = JSON.stringify(e)
    const guardado = copia.guardar(codigo, e)
    if (!guardado || texto.length <= ESTADO_PEQUENO) cambios['anfitrion/estado'] = texto
    transporte.actualizar(base, cambios).then(() => { fallos = 0 }, (error) => {
      for (const ruta of Object.keys(cambios)) delete enviado[ruta] // que el próximo cambio lo vuelva a mandar
      console.error('No se ha podido mandar un cambio de la sala:', error)
      if (parado || ++fallos > REINTENTOS) return
      clearTimeout(reintento)
      reintento = setTimeout(() => { if (!parado) cambiar({}) }, reintentoMs * fallos)
    })
    ponerPlazo()
  }

  function vistaDe(id) {
    try {
      return JSON.stringify(motor.vistaDe(e.estado, id))
    } catch (error) {
      console.error(`El motor «${e.juego}» ha fallado al dar la vista de un jugador:`, error)
      return null
    }
  }

  // ── Lo que llega ──

  function alLlegarAccion(clave, mensaje) {
    if (parado) return
    const borrarla = { [`acciones/${clave}`]: null }
    const accion = leerJSON(mensaje?.a)
    const vale = e.fase === 'partida' && mensaje.p === e.p && typeof accion?.tipo === 'string'
      && e.jugadores.some((j) => j.id === mensaje.de) && !e.hechas.includes(clave)
    const estado = vale ? aplicar(accion, mensaje.de) : e.estado
    if (estado === e.estado) {
      transporte.actualizar(base, borrarla).catch(() => {}) // ya se borrará con la sala
      return
    }
    avanzar(estado, { hechas: [...e.hechas, clave].slice(-RECORDADAS) }, borrarla)
  }

  /** El estado nuevo, o el mismo si la acción no cambia nada. */
  function aplicar(accion, de) {
    try {
      return motor.aplicar(e.estado, { ...accion, de, anfitrion: de === null || de === uid }, contexto())
    } catch (error) {
      console.error(`El motor «${e.juego}» ha fallado con la acción ${JSON.stringify(accion)}:`, error)
      return e.estado
    }
  }

  function avanzar(estado, parcial = {}, extra = {}) {
    if (!motor.terminado(estado)) return cambiar({ ...parcial, estado }, extra)
    const puntuaciones = motor.puntuaciones(estado)
    cambiar({
      ...parcial,
      fase: 'resultado',
      estado: null,
      resultado: { puntuaciones, unidad: motor.unidad?.(estado) ?? null },
      velada: sumarALaVelada(e.velada, e.jugadores, puntuaciones),
    }, extra)
  }

  function ponerPlazo() {
    const plazo = e.fase === 'partida' ? motor.plazo(e.estado) : null
    if (!plazo || parado) return temporizador.quitar()
    temporizador.poner(plazo.fin, () => {
      const estado = aplicar(plazo.accion, null)
      if (estado === e.estado) return console.error(`El motor «${e.juego}» no ha hecho caso a su propio plazo:`, plazo.accion)
      avanzar(estado)
    })
  }

  function alCambiarJugadores(jugadores) {
    presentes = listaDeJugadores(jugadores)
    if (parado || e.fase === 'partida') return
    const cambios = arreglarRepetidos(presentes)
    if (Object.keys(cambios).length) transporte.actualizar(`${base}/jugadores`, cambios).catch(() => {})
  }

  bajas.push(transporte.escuchar(`${base}/jugadores`, alCambiarJugadores))
  bajas.push(transporte.escucharHijos(`${base}/acciones`, alLlegarAccion))
  try {
    cambiar({}) // al recuperarse, vuelve a mandarlo todo: es lo mismo que ya había
  } catch (error) {
    parar() // que no se queden escuchas aplicando acciones de un anfitrión que no ha llegado a arrancar
    throw error
  }

  return {
    /** Elige juego (o ninguno, con null). Se ve en todos los móviles. */
    async elegirJuego(juego, opciones = {}) {
      const nuevo = juego ? await cargarMotor(juego) : null
      if (e.fase === 'partida' || parado) return
      motor = nuevo
      cambiar({ fase: 'vestibulo', juego: nuevo ? juego : null, opciones, resultado: null })
    },
    ponerOpciones(opciones) {
      if (e.fase === 'vestibulo' && JSON.stringify(opciones) !== JSON.stringify(e.opciones)) cambiar({ opciones })
    },
    /** Empieza una partida con todos los que están en la sala. Vale también para «Otra partida». */
    empezar() {
      if (!motor || e.fase === 'partida') return
      const jugadores = presentes.map(paraMotor)
      const opciones = { ...motor.opcionesPorDefecto({ jugadores, modo: 'sala' }), ...e.opciones }
      const estado = motor.crear({ jugadores, opciones, modo: 'sala' }, contexto())
      cambiar({ fase: 'partida', p: e.p + 1, jugadores, opciones, estado, resultado: null, hechas: [] }, { acciones: null })
    },
    /** Corta la partida, sin ganador, y vuelve al vestíbulo con el mismo juego elegido. */
    terminarPartida() {
      if (e.fase === 'partida') cambiar({ fase: 'vestibulo', estado: null })
    },
    /** Quita a alguien de la sala. Solo en el vestíbulo o en el resultado. */
    echar(id) {
      if (e.fase !== 'partida' && id !== uid) transporte.escribir(`${base}/jugadores/${id}`, null).catch(() => {})
    },
    /** Se acabó la sala para todos. */
    cerrarSala() {
      parar()
      copia.borrar(codigo)
      transporte.escribir(base, null).catch(() => {})
    },
    parar,
  }

  function parar() {
    parado = true
    clearTimeout(reintento)
    temporizador.quitar()
    bajas.splice(0).forEach((baja) => baja())
  }
}
