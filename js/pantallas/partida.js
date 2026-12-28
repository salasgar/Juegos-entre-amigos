// La partida en modo un móvil: pinta lo que diga la mesa.
import { crearMesa } from '../mesa.js'
import { borrar, guardar, leer } from '../nucleo/almacen.js'
import { anotarEnLaVelada } from '../nucleo/clasificacion.js'
import { mantenerEncendida } from '../nucleo/pantalla.js'
import { callar } from '../nucleo/voz.js'
import { buscarJuego } from '../juegos/registro.js'
import {
  Aviso, Boton, Confirmar, Cortina, Cuerpo, Dialogo, html, Pantalla, Pie, Reglas, useEffect, useErrorBoundary, useMemo, useReducer, useState,
} from '../ui/componentes.js'
import { useModulo } from './juego.js'
import { ir } from './rutas.js'

export function Partida() {
  const partida = useMemo(() => leer('partida'), [])
  const modulo = useModulo(partida?.juego)
  useEffect(() => { if (!partida) ir('/', { reemplazar: true }) }, [])
  if (!partida || modulo === undefined) return null
  if (modulo === null) return html`<${Averiada} />`
  return html`<${EnJuego} partida=${partida} modulo=${modulo} />`
}

function EnJuego({ partida, modulo }) {
  const juego = buscarJuego(partida.juego)
  const { jugadores, opciones } = partida
  const { motor } = modulo
  const [, repintar] = useReducer((n) => n + 1, 0)
  const [dialogo, setDialogo] = useState(null) // 'salir' | 'ayuda'

  const mesa = useMemo(() => crearMesa({
    motor,
    jugadores,
    opciones,
    estado: partida.estado,
    alCambiar(estado) {
      if (motor.terminado(estado)) return acabar(estado)
      guardar('partida', { ...partida, estado })
      repintar()
    },
  }), [])

  function acabar(estado) {
    const puntuaciones = motor.puntuaciones(estado)
    guardar('resultado', { juego: juego.id, jugadores, opciones, puntuaciones, unidad: motor.unidad?.(estado) })
    anotarEnLaVelada(jugadores, puntuaciones)
    borrar('partida')
    ir('/resultado', { reemplazar: true })
  }

  useEffect(() => {
    const soltar = mantenerEncendida()
    return () => {
      mesa.cerrar()
      callar()
      soltar()
    }
  }, [])

  if (mesa.terminada) return null
  const pantalla = mesa.pantalla()
  const yo = pantalla.yo ?? null
  return html`
    <${Pantalla} titulo=${juego.nombre} acento=${juego.color} iconoSalir="✕" textoSalir="Salir de la partida"
      alSalir=${() => setDialogo('salir')} alAyuda=${() => setDialogo('ayuda')}
      completa=${Boolean(!pantalla.cortina && modulo.pantallaCompleta?.(pantalla.vista))}>
      ${pantalla.cortina
        ? html`<${Cortina} jugador=${pantalla.cortina} alTocar=${mesa.destapar} />`
        : html`<${VistaDelJuego} key=${yo?.id ?? 'mesa'} modulo=${modulo} vista=${pantalla.vista} yo=${yo} jugadores=${jugadores}
            enviar=${(accion) => mesa.enviar(accion, yo?.id ?? null)} modo="mesa" esAnfitrion=${true} reloj=${Date.now} opciones=${opciones} />`}
      ${dialogo === 'ayuda' && html`
        <${Dialogo} titulo="Cómo se juega" alCerrar=${() => setDialogo(null)}>
          <${Reglas} reglas=${modulo.reglas} />
          <${Boton} alTocar=${() => setDialogo(null)} prueba="cerrar-ayuda">Entendido<//>
        <//>`}
      ${dialogo === 'salir' && html`
        <${Confirmar} titulo="¿Salir de la partida?" texto="Se queda guardada: podréis seguirla desde el inicio." si="Salir" no="Seguir jugando"
          alAceptar=${() => ir('/', { reemplazar: true })} alCerrar=${() => setDialogo(null)} />`}
    <//>`
}

/** La vista de un juego; si falla al pintarse, un aviso en vez de una pantalla en blanco. */
export function VistaDelJuego({ modulo, ...props }) {
  const [error] = useErrorBoundary((e) => console.error('La vista del juego ha fallado:', e))
  if (error) return html`<${Averiada} enSala=${props.modo === 'sala'} />`
  return html`<${modulo.Vista} ...${props} />`
}

/** En mesa, la partida averiada se borra; en sala no, que la partida de mesa guardada en este móvil no tiene culpa. */
export const Averiada = ({ enSala = false }) => html`
  <${Cuerpo} centrado><${Aviso} tipo="error">Algo ha fallado y esta partida no puede seguir.<//><//>
  <${Pie}><${Boton} alTocar=${() => { if (!enSala) borrar('partida'); ir('/', { reemplazar: true }) }}>Volver al inicio<//><//>`
