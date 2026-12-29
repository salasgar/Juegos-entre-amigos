// La antesala de un juego: reglas, opciones y «Empezar».
import { crearMesa } from '../mesa.js'
import { guardar, leer } from '../nucleo/almacen.js'
import { leerJugadores, paraMotor } from '../nucleo/jugadores.js'
import { avisoDeEdad, buscarJuego, cargarJuego, motivoNo } from '../juegos/registro.js'
import { Aviso, Boton, Cuerpo, html, Pantalla, Pie, Reglas, Tarjeta, useEffect, useMemo, useRef, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'

export function Juego({ id }) {
  const juego = buscarJuego(id)
  const modulo = useModulo(id)
  const jugadores = useMemo(() => leerJugadores().map(paraMotor), [])
  const motivo = !juego || modulo === null ? 'Este juego todavía no está.' : motivoNo(juego, { n: jugadores.length, modo: 'mesa' })
  if (motivo) {
    return html`
      <${Pantalla} titulo=${juego?.nombre ?? 'Juego'} alSalir=${() => ir('/catalogo')} acento=${juego?.color}>
        <${Cuerpo} centrado><${Aviso}>${motivo}<//><//>
        <${Pie}><${Boton} alTocar=${() => ir('/catalogo')}>Ver los juegos<//><//>
      <//>`
  }
  if (!modulo) return html`<${Pantalla} titulo=${juego.nombre} alSalir=${() => ir('/catalogo')} acento=${juego.color} />`
  return html`<${Antesala} juego=${juego} modulo=${modulo} jugadores=${jugadores} />`
}

function Antesala({ juego, modulo, jugadores }) {
  const [opciones, cambiar] = useOpciones(juego.id, modulo.motor, jugadores, 'mesa')
  const [yaJugado] = useState(() => leer(`jugado.${juego.id}`, false)) // las reglas, abiertas solo la primera vez
  return html`
    <${Pantalla} titulo=${juego.nombre} alSalir=${() => ir('/catalogo')} acento=${juego.color}>
      <${Cuerpo}>
        <div class="antesala-portada"><span aria-hidden="true">${juego.icono}</span><p>${juego.lema}</p></div>
        <${AvisoEdad} juego=${juego} modo="mesa" jugadores=${jugadores} />
        <${Tarjeta}>
          <details class="antesala-reglas" open=${!yaJugado}>
            <summary>Cómo se juega</summary>
            <${Reglas} reglas=${modulo.reglas} />
          </details>
        <//>
        ${modulo.Opciones && html`
          <${Tarjeta}>
            <h2>Opciones</h2>
            <${modulo.Opciones} opciones=${opciones} cambiar=${cambiar} jugadores=${jugadores} modo="mesa" />
          <//>`}
      <//>
      <${Pie}><${Boton} grande alTocar=${() => empezarPartida(juego.id, modulo.motor, jugadores, opciones)} prueba="empezar">Empezar<//><//>
    <//>`
}

/** «Este juego es desde 7 años…», si hay peques y no es para ellos. Se asoma solo, para que no quede bajo el pliegue. */
export function AvisoEdad({ juego, modo, jugadores }) {
  const texto = avisoDeEdad(juego, modo, jugadores)
  const caja = useRef()
  useEffect(() => { caja.current?.scrollIntoView({ block: 'nearest' }) }, [texto])
  return texto && html`<div ref=${caja} class="aviso-edad" data-prueba="aviso-edad"><${Aviso} icono="🧒">${texto}<//></div>`
}

/** Crea la partida en este móvil (modo mesa), la guarda y abre su pantalla. */
export function empezarPartida(id, motor, jugadores, opciones, { reemplazar = false } = {}) {
  const mesa = crearMesa({ motor, jugadores, opciones })
  guardar('partida', { juego: id, jugadores, opciones, estado: mesa.estado })
  guardar(`jugado.${id}`, true)
  mesa.cerrar()
  ir('/partida', { reemplazar })
}

/** El módulo de un juego: `undefined` mientras carga, `null` si no existe. */
export function useModulo(id) {
  const [cargado, setCargado] = useState({})
  useEffect(() => {
    let vigente = true
    cargarJuego(id).then((modulo) => { if (vigente) setCargado({ id, modulo }) })
    return () => { vigente = false }
  }, [id])
  return cargado.id === id ? cargado.modulo : undefined
}

/** Las opciones de un juego: las de fábrica del motor más lo que se cambió la última vez en este móvil. */
export function useOpciones(id, motor, jugadores, modo) {
  const clave = `opciones.${id}`
  const [cambios, setCambios] = useState(() => leer(clave, {}))
  const opciones = useMemo(() => {
    const deFabrica = motor.opcionesPorDefecto({ jugadores, modo })
    return Object.fromEntries(Object.entries(deFabrica).map(([k, v]) => [k, cambios[k] ?? v]))
  }, [cambios, jugadores, modo])
  function cambiar(parcial) {
    const nuevos = { ...cambios, ...parcial }
    guardar(clave, nuevos)
    setCambios(nuevos)
  }
  return [opciones, cambiar]
}
