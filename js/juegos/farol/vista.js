import { sonar } from '../../nucleo/sonido.js'
import { enumerar } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Aviso, Boton, BotonVoz, CampoTexto, clases, Contador, Cronometro, Cuerpo, Ficha, html, Marcador, Pie, Segmentos,
  Tarjeta, useEffect, useLayoutEffect, useState,
} from '../../ui/componentes.js'
import { Espera, ListaHechos } from '../../ui/espera.js'
import { clave, MAXIMO } from './motor.js'

export function Vista(props) {
  const { vista, yo } = props
  const Fase = { escribir: Escribir, votar: Votar, revelar: Revelar }[vista.fase]
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  // Una `key` por fase, ronda, carta y jugador: así no se queda en pantalla nada de lo anterior.
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.ronda}-${vista.paso}-${yo?.id}`} ...${props} jugador=${jugador} />`
}

const Cabeza = ({ vista, reloj }) => html`
  <div class="fa-cabeza">
    <${Ficha}>Ronda ${vista.ronda} de ${vista.rondas}<//>
    ${vista.plazo && html`<${Cronometro} fin=${vista.plazo.fin} total=${vista.plazo.total} reloj=${reloj} tamano="s" />`}
  </div>`

/** El dato con su hueco, o la palabra rara. */
function Pregunta({ vista, conVoz }) {
  const palabra = vista.tipo === 'palabra'
  const trozos = vista.p.split('___')
  return html`
    <${Tarjeta} clase="fa-pregunta">
      ${palabra
        ? html`<p class="fa-antes">¿Qué significa…</p><p class="fa-palabra" data-prueba="pregunta">${vista.p}<span class="fa-interrogacion">?</span></p>`
        : html`<p class="fa-dato" data-prueba="pregunta">${trozos[0]}<span class="fa-hueco" role="img" aria-label="hueco"></span>${trozos[1]}</p>`}
      ${conVoz && html`<${BotonVoz} texto=${palabra ? `¿Qué significa ${vista.p}?` : vista.p} />`}
    <//>`
}

const ConAyuda = ({ yo }) => yo?.nivel === 1 && html`<${Aviso} icono="🤝">Que te ayude alguien que no esté jugando.<//>`

function Escribir({ vista, yo, jugadores, enviar, modo, esAnfitrion, reloj }) {
  const [texto, setTexto] = useState('')
  // De efecto «layout»: el campo se vacía a la vez que sale el aviso, sin llevarse lo que ya se esté escribiendo.
  useLayoutEffect(() => {
    if (!vista.yaSupo) return
    setTexto('')
    sonar('acierto')
    vibrar([80, 60, 80])
  }, [vista.yaSupo])

  if (modo === 'sala' && vista.listos.includes(yo.id)) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.listos} titulo="Falta gente por inventar" esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Cabeza} vista=${vista} reloj=${reloj} />
        <${Pregunta} vista=${vista} />
      <//>`
  }
  const vale = clave(texto) !== '' // solo emojis o signos: el motor no lo aceptaría
  const mandar = () => vale && enviar({ tipo: 'escribir', texto })
  return html`
    <${Cuerpo} key="escribir">
      <${Cabeza} vista=${vista} reloj=${reloj} />
      <${Pregunta} vista=${vista} conVoz />
      ${vista.yaSupo && html`
        <${Aviso} tipo="exito" icono="🎯"><b data-prueba="era-verdad">¡Esa es la verdadera!</b> Ya tienes 1 punto. Invéntate otra.<//>`}
      <${ConAyuda} yo=${yo} />
      <${CampoTexto} etiqueta=${modo === 'mesa' ? `${yo.nombre}, inventa tu respuesta` : 'Inventa una respuesta que cuele'}
        valor=${texto} alCambiar=${setTexto} alAceptar=${mandar} maximo=${MAXIMO} varias=${vista.tipo === 'palabra'} prueba="farol" />
      <p class="suave fa-nota">Que parezca verdad: ganas un punto por cada persona que se la crea.</p>
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!vale} alTocar=${mandar} prueba="enviar">Enviar mi farol<//>
      <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'pasar' })} prueba="pasar">No se me ocurre nada<//>
    <//>`
}

function Votar({ vista, yo, jugadores, enviar, modo, esAnfitrion, reloj }) {
  const [elegida, setElegida] = useState(null)
  if (modo === 'sala' && vista.miVoto !== null) {
    const mia = vista.lista.find((o) => o.n === vista.miVoto)
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.hanVotado} titulo="Falta gente por votar" esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Cabeza} vista=${vista} reloj=${reloj} />
        <p class="fa-votado" data-prueba="votado"><span class="suave">Has votado</span><strong>${mia?.texto}</strong></p>
      <//>`
  }
  return html`
    <${Cuerpo} key="votar">
      <${Cabeza} vista=${vista} reloj=${reloj} />
      <${Pregunta} vista=${vista} conVoz />
      <h2 class="centro">${modo === 'mesa' ? `${yo.nombre}, ¿cuál es la verdad?` : '¿Cuál es la verdad?'}</h2>
      <${ConAyuda} yo=${yo} />
      <div class="fa-lista" role="radiogroup" aria-label="Respuestas">
        ${vista.lista.map((o) => html`
          <button type="button" role="radio" key=${o.n} class=${clases('fa-opcion', elegida === o.n && 'fa-elegida')}
            aria-checked=${elegida === o.n ? 'true' : 'false'} data-prueba="opcion"
            onClick=${() => { sonar('toque'); setElegida(o.n) }}>${o.texto}</button>`)}
      </div>
      ${modo === 'sala' && html`<${ListaHechos} jugadores=${jugadores} hechos=${vista.hanVotado} />`}
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${elegida === null} alTocar=${() => enviar({ tipo: 'votar', n: elegida })} prueba="votar">
        ${elegida === null ? 'Elige una' : 'Votar esta'}
      <//>
      ${modo === 'sala' && esAnfitrion && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación ya<//>`}
    <//>`
}

const Gente = ({ ids, jugador }) => html`
  <ul class="fa-gente">
    ${ids.map((id) => html`<li key=${id}><${Avatar} jugador=${jugador(id)} tamano="s" />${jugador(id).nombre}</li>`)}
  </ul>`

function Revelar({ vista, yo, jugadores, jugador, enviar, esAnfitrion }) {
  const { carta, paso, pasos, sabios, ganan, puntos } = vista
  const { texto, autores, votantes, verdad } = carta
  const ultima = paso === pasos - 1
  useEffect(() => {
    sonar(verdad ? 'fanfarria' : 'redoble')
    vibrar(verdad ? [120, 80, 200] : 80)
  }, [])
  const quienes = (ids) => enumerar(ids.map((id) => jugador(id).nombre))
  return html`
    <${Cuerpo} centrado=${!verdad} key="revelar">
      <${Cabeza} vista=${vista} />
      <${Pregunta} vista=${vista} />
      <${Tarjeta} clase=${clases('fa-carta', verdad && 'fa-verdad', 'entra')}>
        <p class="suave">${verdad ? '✅ La verdad es…' : `Farol ${paso + 1} de ${pasos - 1}`}</p>
        <p class="fa-texto" data-prueba="carta">${texto}</p>
        ${!verdad && html`
          <div class="fa-despues">
            <p class="fa-autor" data-prueba="autor">
              ${autores.length
                ? html`🎭 Farol de <b>${quienes(autores)}</b>`
                : html`🎭 De relleno: <b>no es de nadie</b>`}
            </p>
          </div>`}
      <//>
      <div class=${clases('fa-picaron', !verdad && 'fa-despues')}>
        <p class="suave" data-prueba="picaron">
          ${votantes.length
            ? (verdad ? 'La han acertado' : 'Han picado')
            : (verdad ? 'Nadie la ha acertado' : 'No ha picado nadie')}
        </p>
        <${Gente} ids=${votantes} jugador=${jugador} />
        ${verdad && sabios.length > 0 && html`
          <p class="suave">Ya la sabían al escribir</p><${Gente} ids=${sabios} jugador=${jugador} />`}
      </div>
      ${verdad && html`
        <h2>En esta ronda</h2>
        <ul class="fa-ganan" data-prueba="ganan">
          ${jugadores.filter((j) => ganan[j.id] > 0).map((j) => html`
            <li key=${j.id}><${Avatar} jugador=${j} tamano="s" /><span>${j.nombre}</span><b>+${ganan[j.id]}</b></li>`)}
          ${jugadores.every((j) => !ganan[j.id]) && html`<li class="suave">Nadie ha sumado puntos.</li>`}
        </ul>
        <h2>Clasificación</h2>
        <${Marcador} jugadores=${jugadores} puntuaciones=${puntos} resaltar=${yo?.id} />`}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">
            ${!ultima ? (paso === pasos - 2 ? 'Ver la verdad' : 'Siguiente farol') : vista.ronda < vista.rondas ? 'Siguiente ronda' : 'Ver quién gana'}
          <//>`
        : html`<p class="centro suave">Quien dirige la partida va pasando.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${3} max=${10} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />
    <${Segmentos} etiqueta="Nivel" valor=${opciones.nivel} prueba="nivel" alCambiar=${(nivel) => cambiar({ nivel })}
      ayuda=${opciones.nivel === 'grupo' ? 'El de quien tenga menos años, sin contar a los peques' : 'Para todos igual'}
      opciones=${[{ valor: 'grupo', texto: 'Auto' }, { valor: 2, texto: 'Niños' }, { valor: 3, texto: 'Jóvenes' }, { valor: 4, texto: 'Adultos' }]} />`
}
