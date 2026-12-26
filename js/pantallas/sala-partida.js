// La partida y el resultado en una sala, tal como los ve cada jugador en su móvil.
import { guardar } from '../nucleo/almacen.js'
import { callar } from '../nucleo/voz.js'
import { buscarJuego, motivoNo } from '../juegos/registro.js'
import {
  Aviso, Boton, Confirmar, Cuerpo, Dialogo, html, Pantalla, Pie, Reglas, useEffect, useState,
} from '../ui/componentes.js'
import { useModulo } from './juego.js'
import { VistaDelJuego } from './partida.js'
import { Clasificacion } from './resultado.js'
import { TablaDeCopas } from './velada.js'

export function PartidaEnSala({ sesion, salir }) {
  const { foto, cliente, anfitrion, reloj } = sesion
  const { publico, vista, esAnfitrion } = foto
  const juego = buscarJuego(publico.juego)
  const modulo = useModulo(publico.juego)
  const [dialogo, setDialogo] = useState(null) // 'salir' | 'ayuda'
  const yo = publico.jugadores.find((j) => j.id === foto.yo.id)

  useEffect(() => {
    guardar(`jugado.${juego.id}`, true)
    return callar
  }, [])

  return html`
    <${Pantalla} titulo=${juego.nombre} acento=${juego.color} iconoSalir="✕" textoSalir="Salir de la partida"
      alSalir=${() => setDialogo('salir')} alAyuda=${modulo && (() => setDialogo('ayuda'))} completa=${Boolean(modulo?.pantallaCompleta?.(vista))}>
      <${SinConexion} foto=${foto} />
      ${modulo && html`
        <${VistaDelJuego} modulo=${modulo} vista=${vista} yo=${yo} jugadores=${publico.jugadores} enviar=${cliente.enviar} modo="sala"
          esAnfitrion=${esAnfitrion} reloj=${reloj} opciones=${publico.opciones} />`}
      ${modulo === null && html`<${Cuerpo} centrado><${Aviso} tipo="error">Este juego no se ha podido cargar. Recarga la página.<//><//>`}
      ${dialogo === 'ayuda' && html`
        <${Dialogo} titulo="Cómo se juega" alCerrar=${() => setDialogo(null)}>
          <${Reglas} reglas=${modulo.reglas} />
          <${Boton} alTocar=${() => setDialogo(null)} prueba="cerrar-ayuda">Entendido<//>
        <//>`}
      ${dialogo === 'salir' && (esAnfitrion
        ? html`
          <${Dialogo} titulo="¿Dejamos esta partida?" alCerrar=${() => setDialogo(null)}>
            <p>La sala la llevas tú. Si terminas la partida, nadie gana copa y volvéis todos al vestíbulo.</p>
            <${Boton} alTocar=${() => setDialogo(null)} prueba="seguir-jugando">Seguir jugando<//>
            <${Boton} tipo="secundario" alTocar=${() => anfitrion?.terminarPartida()} prueba="terminar-partida">Terminar la partida<//>
            <${Boton} tipo="suave" alTocar=${salir} prueba="cerrar-sala">Cerrar la sala para todos<//>
          <//>`
        : html`
          <${Confirmar} titulo="¿Salir de la partida?" texto="Los demás siguen jugando. Puedes volver a tu sitio con el mismo código." si="Salir"
            no="Seguir jugando" alAceptar=${salir} alCerrar=${() => setDialogo(null)} />`)}
    <//>`
}

export function ResultadoEnSala({ sesion, salir }) {
  const { foto, anfitrion } = sesion
  const { publico, esAnfitrion } = foto
  const { puntuaciones, unidad } = publico.resultado
  const juego = buscarJuego(publico.juego)
  const [saliendo, setSaliendo] = useState(false)
  const motivo = motivoNo(juego, { n: foto.jugadores.length, modo: 'sala' })
  return html`
    <${Pantalla} titulo=${juego.nombre} acento=${juego.color} iconoSalir="✕" textoSalir="Salir de la sala" alSalir=${() => setSaliendo(true)}>
      <${SinConexion} foto=${foto} />
      <${Cuerpo}>
        <${Clasificacion} jugadores=${publico.jugadores} puntuaciones=${puntuaciones} unidad=${unidad ?? undefined} yo=${foto.yo.id} />
        ${publico.velada.partidas > 1 && html`
          <h2>Copas de la velada</h2>
          <${TablaDeCopas} velada=${publico.velada} />`}
      <//>
      <${Pie}>
        ${esAnfitrion
          ? html`
            <${Boton} desactivado=${!anfitrion || Boolean(motivo)} alTocar=${() => anfitrion.empezar()} prueba="otra-partida">${motivo || 'Otra partida'}<//>
            <${Boton} tipo="secundario" desactivado=${!anfitrion} alTocar=${() => anfitrion.elegirJuego(null)} prueba="otro-juego">Otro juego<//>`
          : html`<p class="centro suave">${foto.anfitrion?.nombre ?? 'El anfitrión'} decide si jugáis otra partida.</p>`}
      <//>
      ${saliendo && html`
        <${Confirmar} titulo=${esAnfitrion ? '¿Cerrar la sala?' : '¿Salir de la sala?'} si=${esAnfitrion ? 'Cerrar' : 'Salir'} no="Quedarme"
          texto=${esAnfitrion ? 'La has creado tú: si sales, se cierra para todos.' : 'Puedes volver a entrar con el mismo código.'}
          alAceptar=${salir} alCerrar=${() => setSaliendo(false)} />`}
    <//>`
}

/** Una franja que avisa de que este móvil, o el que lleva la partida, no tiene conexión. */
export function SinConexion({ foto }) {
  const { conectado, anfitrion, esAnfitrion } = foto
  const aviso = !conectado
    ? 'Sin conexión. En cuanto vuelva, sigues donde estabas.'
    : !esAnfitrion && anfitrion && !anfitrion.conectado ? `${anfitrion.nombre} lleva la partida y se ha quedado sin conexión. Esperad un momento.` : ''
  return aviso && html`<p class="sala-sin-conexion" role="status" data-prueba="sin-conexion">${aviso}</p>`
}
