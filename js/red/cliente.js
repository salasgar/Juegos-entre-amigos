// Un jugador de una sala (también el anfitrión, que además lleva el motor en anfitrion.js): escucha lo público y su
// vista, y manda acciones.
import { CADUCA, leerJSON, listaDeJugadores, MAX_EN_SALA, rutaDeSala } from './sala.js'

/**
 * `alCambiar()` avisa de que hay algo nuevo; lo que hay se lee con `foto()`.
 */
export function crearCliente({ transporte, codigo, uid, alCambiar = () => {} }) {
  const base = rutaDeSala(codigo)
  const bajas = []
  let meta // undefined: aún no se sabe; null: no hay sala
  let creada = null // se puede leer aunque la sala haya caducado; lo demás, no
  let jugadores
  let publico
  let vista = null
  let hubo = false // ¿ha existido la sala mientras se miraba?
  let dentro = false // ¿se ha entrado desde este móvil?
  let visto = false // ¿ha salido ya este jugador en la lista?
  let conectado = true
  let anularCaida = null
  let activo = true

  const fallo = (error) => console.error('No se ha podido mandar algo a la sala:', error)

  function escuchar(ruta, cb) {
    bajas.push(transporte.escuchar(`${base}/${ruta}`, (valor) => {
      cb(valor)
      alCambiar()
    }))
  }

  escuchar('meta', (valor) => {
    meta = valor
    hubo ||= Boolean(valor)
  })
  escuchar('meta/creada', (valor) => { creada = valor })
  escuchar('jugadores', (valor) => {
    jugadores = listaDeJugadores(valor)
    const yo = jugadores.find((j) => j.id === uid)
    const estoy = Boolean(yo)
    // Ha recargado la página (sigue en su sitio), o el aviso de una caída vieja llega cuando ya ha vuelto.
    if (estoy && (!dentro || (conectado && !yo.conectado))) presentarse()
    if (dentro && visto && !estoy) anularCaida?.() // lo han quitado: que al cerrar la página no deje restos
    visto ||= estoy
  })
  escuchar('publico', (valor) => { publico = leerJSON(valor) })
  escuchar(`vistas/${uid}`, (valor) => { vista = valor && { p: valor.p, v: leerJSON(valor.v) } })
  bajas.push(transporte.escucharConexion((si) => {
    if (si && !conectado && dentro) presentarse()
    conectado = si
    alCambiar()
  }))

  /** Este móvil está aquí; y si se cae, que se sepa. */
  function presentarse() {
    dentro = true
    transporte.escribir(`${base}/jugadores/${uid}/conectado`, true).catch(fallo)
    vigilarCaida()
  }

  function vigilarCaida() {
    transporte.alDesconectar(`${base}/jugadores/${uid}/conectado`, false).then((anular) => {
      if (activo && dentro) anularCaida = anular
      else anular()
    }).catch(fallo)
  }

  function situacion() {
    if (meta === null || (creada && transporte.horaServidor() - creada >= CADUCA)) return hubo ? 'cerrada' : 'no-existe'
    if (!meta || !jugadores || !publico) return 'cargando'
    const estoy = jugadores.some((j) => j.id === uid)
    if (dentro && visto && !estoy) return 'echado'
    if (!estoy) return dentro ? 'cargando' : publico.fase !== 'vestibulo' ? 'esperar-turno' : jugadores.length >= MAX_EN_SALA ? 'llena' : 'fuera'
    if (publico.fase === 'vestibulo') return 'vestibulo'
    if (!publico.jugadores.some((j) => j.id === uid)) return 'esperar-turno'
    if (publico.fase === 'resultado') return 'resultado'
    return vista?.p === publico.p ? 'partida' : 'cargando'
  }

  return {
    /**
     * Cómo está la sala vista desde este móvil:
     * - situacion: 'cargando' | 'no-existe' | 'cerrada' | 'echado' | 'llena' | 'fuera' (puede entrar) | 'esperar-turno'
     *   (hay una partida en marcha sin él) | 'vestibulo' | 'partida' | 'resultado'
     * - jugadores: los de la sala; publico: ver anfitrion.js; vista: la de este jugador, solo en 'partida'
     */
    foto() {
      const anfitrion = jugadores?.find((j) => j.id === meta?.anfitrion) ?? null
      return {
        situacion: situacion(),
        conectado,
        esAnfitrion: meta?.anfitrion === uid,
        anfitrion,
        jugadores: jugadores ?? [],
        yo: jugadores?.find((j) => j.id === uid) ?? null,
        publico,
        vista: vista?.v ?? null,
      }
    },
    /** Entra en la sala con ese perfil. De la edad solo sale el nivel. */
    entrar({ nombre, nivel, color, emoji }) {
      dentro = true
      visto = false
      transporte.escribir(`${base}/jugadores/${uid}`, { nombre, nivel, color, emoji, conectado: true, entro: transporte.horaServidor() }).catch(fallo)
      vigilarCaida()
    },
    cambiarPerfil({ nombre, nivel, color, emoji }) {
      transporte.actualizar(`${base}/jugadores/${uid}`, { nombre, nivel, color, emoji }).catch(fallo)
    },
    enviar(accion) {
      transporte.empujar(`${base}/acciones`, { de: uid, a: JSON.stringify(accion), p: publico?.p ?? 0 }).catch(fallo)
    },
    /** Deja la sala. A mitad de partida conserva el sitio, por si vuelve; si no, desaparece de la lista. */
    salir() {
      const enPartida = ['partida', 'cargando'].includes(situacion())
      const estaba = dentro
      dentro = false // antes de escribir: que la propia escritura no vuelva a presentarlo
      if (estaba && meta) {
        transporte.escribir(`${base}/jugadores/${uid}${enPartida ? '/conectado' : ''}`, enPartida ? false : null).catch(fallo)
      }
      parar()
    },
    /** Se va de la pantalla sin despedirse (atrás del navegador): sale como desconectado y puede volver. */
    ausentarse() {
      const estaba = dentro
      dentro = false
      if (activo && estaba && meta && jugadores?.some((j) => j.id === uid)) {
        transporte.escribir(`${base}/jugadores/${uid}/conectado`, false).catch(fallo)
      }
      parar()
    },
  }

  function parar() {
    activo = false
    dentro = false
    anularCaida?.()
    bajas.splice(0).forEach((baja) => baja())
  }
}
