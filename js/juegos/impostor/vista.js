import { sonar } from '../../nucleo/sonido.js'
import { separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, clases, Contador, Cuerpo, Dialogo, Ficha, html, Marcador, Pie, Segmentos, SelectorJugador, Tarjeta, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera, ListaHechos } from '../../ui/espera.js'

const TANDAS = ['Primera', 'Segunda', 'Tercera']

export function Vista(props) {
  const { vista, yo } = props
  const Fase = { palabra: Palabra, pistas: vista.repasa ? Palabra : Pistas, voto: Voto, resultado: Resultado }[vista.fase]
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  // Una `key` por fase, ronda y jugador: así no se queda en pantalla nada de lo anterior.
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.ronda}-${yo?.id}-${vista.repasa}`} ...${props} jugador=${jugador} />`
}

/** La palabra solo se ve mientras se mantiene pulsada, para que no la lea quien está al lado. */
function PalabraSecreta({ palabra, alVer, pequena }) {
  const [visible, setVisible] = useState(false)
  const { emoji, texto } = separarEmoji(palabra)
  const ocultar = () => setVisible(false)
  const mostrar = () => {
    setVisible(true)
    alVer?.()
  }
  return html`
    <button type="button" class=${clases('im-secreta', pequena && 'im-secreta-pequena', visible && 'im-secreta-visible')} data-prueba="palabra"
      onPointerDown=${(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); mostrar() }}
      onPointerUp=${ocultar} onPointerCancel=${ocultar} onLostPointerCapture=${ocultar} onBlur=${ocultar}
      onKeyDown=${(e) => { if (e.key === 'Enter' || e.key === ' ') mostrar() }} onKeyUp=${ocultar}
      onContextMenu=${(e) => e.preventDefault()}>
      ${visible
        ? html`${emoji && html`<span class="im-emoji" aria-hidden="true">${emoji}</span>`}<strong data-prueba="palabra-vista">${texto}</strong>`
        : html`<span class="im-tapa" aria-hidden="true">🤫</span><span>${pequena ? 'Mantén pulsado para ver tu palabra' : 'Mantén pulsado aquí para ver tu palabra'}</span>`}
    </button>`
}

const Ronda = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda} de ${vista.rondas}<//>`

function Palabra({ vista, yo, jugadores, enviar, modo, esAnfitrion }) {
  const [mirada, setMirada] = useState(false)
  if (modo === 'sala' && vista.listos.includes(yo.id)) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.listos} titulo="Falta gente por mirar su palabra" esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Ronda} vista=${vista} />
        <${PalabraSecreta} palabra=${vista.palabra} pequena />
      <//>`
  }
  return html`
    <${Cuerpo} centrado key="palabra">
      <${Ronda} vista=${vista} />
      <h2>${modo === 'mesa' ? `${yo.nombre}, esta es tu palabra secreta` : 'Tu palabra secreta'}</h2>
      <${PalabraSecreta} palabra=${vista.palabra} alVer=${() => setMirada(true)} />
      <p class="suave">Que no la vea nadie. La del impostor es distinta, pero ni él lo sabe.</p>
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!mirada} alTocar=${() => enviar({ tipo: 'listo' })} prueba="listo">
        ${mirada ? (vista.repasa ? 'Ya la recuerdo' : 'Listo') : 'Mírala antes'}
      <//>
    <//>`
}

function Pistas({ vista, jugadores, jugador, enviar, modo, esAnfitrion }) {
  const [repasar, setRepasar] = useState(false)
  const empieza = jugador(vista.empieza)
  const ultima = vista.tanda === vista.tandas
  return html`
    <${Cuerpo} centrado key=${`pistas-${vista.tanda}`}>
      <${Ronda} vista=${vista} />
      <h2 class="im-tanda">${vista.tandas === 1 ? 'Tanda de pistas' : `${TANDAS[vista.tanda - 1]} tanda de pistas`}</h2>
      <${Avatar} jugador=${empieza} tamano="l" />
      <p class="im-empieza">Empieza <b>${empieza.nombre}</b> y seguís hacia la derecha</p>
      <p class="suave">Cada uno dice en voz alta ${vista.tanda === 1 ? 'una' : 'otra'} palabra o expresión relacionada con su palabra secreta.</p>
      ${vista.palabra && html`<${PalabraSecreta} palabra=${vista.palabra} pequena />`}
      ${!esAnfitrion && html`<small>Cuando acabéis la tanda, quien dirige la partida la cierra.</small>`}
    <//>
    ${esAnfitrion && html`
      <${Pie}>
        <${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${ultima ? 'Ya está: a votar' : 'Ya está: otra tanda'}<//>
        ${modo === 'mesa' && html`
          <${Boton} tipo="suave" alTocar=${() => setRepasar(true)} prueba="repasar">¿Alguien no recuerda su palabra?<//>`}
      <//>`}
    ${repasar && html`
      <${Dialogo} titulo="¿Quién quiere ver su palabra otra vez?" alCerrar=${() => setRepasar(false)}>
        <${SelectorJugador} jugadores=${jugadores} alElegir=${(id) => { setRepasar(false); enviar({ tipo: 'repasar', id }) }} prueba="repasa" />
        <${Boton} tipo="secundario" alTocar=${() => setRepasar(false)}>Nadie<//>
      <//>`}`
}

function Voto({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  const [elegido, setElegido] = useState(vista.miVoto)
  const conYo = jugadores.map((j) => (j.id === yo.id ? { ...j, nombre: `${j.nombre} (tú)` } : j))
  const votado = vista.miVoto && elegido === vista.miVoto
  return html`
    <${Cuerpo} key="voto">
      <div class="centro pila">
        <h2>${modo === 'mesa' ? `${yo.nombre}, ¿quién es el impostor?` : '¿Quién es el impostor?'}</h2>
        <p class="suave">Si crees que eres tú, vótate.</p>
      </div>
      <${SelectorJugador} jugadores=${conYo} elegido=${elegido} alElegir=${setElegido} />
      <${PalabraSecreta} palabra=${vista.palabra} pequena />
      ${modo === 'sala' && html`<${ListaHechos} jugadores=${jugadores} hechos=${vista.hanVotado} />`}
    <//>
    <${Pie}>
      ${votado
        ? html`<p class="centro im-votado" data-prueba="votado">Has votado a ${elegido === yo.id ? 'ti' : jugador(elegido).nombre} ✓<br />
            <small>Puedes cambiarlo hasta que voten todos</small></p>`
        : html`<${Boton} grande desactivado=${!elegido} alTocar=${() => enviar({ tipo: 'votar', id: elegido })} prueba="votar">
            ${!elegido ? 'Elige a alguien' : elegido === yo.id ? 'Votarme a mí' : `Votar a ${jugador(elegido).nombre}`}
          <//>`}
      ${modo === 'sala' && esAnfitrion && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación ya<//>`}
    <//>`
}

function Resultado({ vista, yo, jugadores, jugador, enviar, esAnfitrion }) {
  const { impostor, palabras, votos, aciertan } = vista
  const acierto = yo && aciertan.includes(yo.id)
  useEffect(() => {
    sonar(!yo || acierto ? 'acierto' : 'fallo')
    vibrar(120)
  }, [])
  return html`
    <${Cuerpo} key="resultado">
      <${Tarjeta} clase="im-culpable entra">
        <${Avatar} jugador=${jugador(impostor)} tamano="l" />
        <p><span class="suave">El impostor era</span><strong data-prueba="impostor">${jugador(impostor).nombre}${yo?.id === impostor ? ' (¡tú!)' : ''}</strong></p>
      <//>
      <div class="im-palabras">
        <p><span class="suave">Su palabra</span><strong>${palabras.impostor}</strong></p>
        <p><span class="suave">La de los demás</span><strong>${palabras.comun}</strong></p>
      </div>
      <h2>Quién ha votado a quién</h2>
      <ul class="im-votos" data-prueba="votos">
        ${jugadores.map((j) => {
          const a = votos[j.id] && jugador(votos[j.id])
          const bien = aciertan.includes(j.id)
          return html`
            <li key=${j.id} class=${bien ? 'im-bien' : ''} data-nombre=${j.nombre} data-a=${a?.nombre ?? ''}>
              <span class="im-quien"><${Avatar} jugador=${j} tamano="s" />${j.nombre}</span>
              <span aria-label="ha votado a">→</span>
              ${a
                ? html`<span class="im-quien"><${Avatar} jugador=${a} tamano="s" />${a.id === j.id ? 'Sí mismo' : a.nombre}</span>`
                : html`<span class="suave">No ha votado</span>`}
              <b>${bien ? '+1' : ''}</b>
            </li>`
        })}
      </ul>
      <h2>Clasificación</h2>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">${vista.ronda < vista.rondas ? 'Siguiente ronda' : 'Ver quién gana'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente ronda.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  const fijo = opciones.nivel !== 'grupo'
  return html`
    <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${3} max=${10} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />
    <${Contador} etiqueta="Tandas de pistas" valor=${opciones.tandas} min=${1} max=${3} alCambiar=${(tandas) => cambiar({ tandas })} prueba="tandas" />
    <${Segmentos} etiqueta="Palabras" valor=${fijo ? 'fijo' : 'grupo'} prueba="nivel"
      ayuda=${fijo ? 'Del nivel que elijáis' : 'Las que conozca el más joven, sin contar a los peques'}
      opciones=${[{ valor: 'grupo', texto: 'Según el grupo' }, { valor: 'fijo', texto: 'Fijas' }]}
      alCambiar=${(v) => cambiar({ nivel: v === 'fijo' ? 3 : 'grupo' })} />
    ${fijo && html`
      <${Segmentos} etiqueta="Nivel" valor=${opciones.nivel} prueba="nivel-fijo" alCambiar=${(nivel) => cambiar({ nivel })}
        opciones=${[{ valor: 1, texto: 'Peques' }, { valor: 2, texto: 'Niños' }, { valor: 3, texto: 'Jóvenes' }, { valor: 4, texto: 'Adultos' }]} />`}`
}
