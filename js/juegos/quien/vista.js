import { sonar } from '../../nucleo/sonido.js'
import { enumerar, plural } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, clases, Confeti, Contador, Cuerpo, Ficha, html, Marcador, Pie, Segmentos, SelectorJugador,
  useEffect, useLectura, useRef, useRestante, useState,
} from '../../ui/componentes.js'
import { ListaHechos } from '../../ui/espera.js'

export function Vista(props) {
  const { vista, yo } = props
  const Fase = { pregunta: Pregunta, cuenta: Cuenta, senalar: Senalar, voto: Voto, recuento: Recuento, diplomas: Diplomas }[vista.fase]
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  // Una `key` por fase, pregunta y jugador: así no se queda en pantalla nada de lo anterior.
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.ronda}-${vista.pregunta}-${yo?.id}`} ...${props} jugador=${jugador} />`
}

const enVoz = (pregunta) => `¿Quién de nosotros ${pregunta.slice(1)}?`
const titulo = (pregunta) => `Quien ${pregunta.slice(1)}`

const Ronda = ({ vista }) => html`<${Ficha}>Pregunta ${vista.ronda} de ${vista.total}<//>`

const Enunciado = ({ vista, pequeno }) => html`
  <div class=${clases('qn-enunciado', pequeno && 'qn-enunciado-pequeno')} data-prueba="pregunta">
    <span class="qn-quien">¿Quién de nosotros</span>
    <strong>…${vista.pregunta.slice(1)}?</strong>
  </div>`

function Pregunta({ vista, enviar }) {
  const tres = vista.forma === 'tres'
  useLectura(enVoz(vista.pregunta), { activa: tres || vista.peque })
  return html`
    <${Cuerpo} centrado key="pregunta">
      <${Ronda} vista=${vista} />
      <${Enunciado} vista=${vista} />
      <${BotonVoz} texto=${enVoz(vista.pregunta)} />
      <p class="suave">${tres ? 'Pensad a quién vais a señalar.' : 'Ahora cada uno vota en secreto.'}</p>
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${tres ? '¡A la de tres!' : 'A votar'}<//>
      <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'otra' })} prueba="otra">Otra pregunta<//>
    <//>`
}

function Cuenta({ vista, reloj }) {
  const falta = useRestante(vista.plazo.fin, reloj)
  const numero = Math.min(3, Math.max(1, Math.ceil(falta / 1000)))
  useEffect(() => sonar('tic'), [numero])
  return html`
    <${Cuerpo} centrado key="cuenta">
      <${Enunciado} vista=${vista} pequeno />
      <p class="qn-numero entra" key=${numero} data-prueba="cuenta">${numero}</p>
    <//>`
}

function Senalar({ vista, jugadores, jugador, enviar }) {
  const [elegidos, setElegidos] = useState([])
  useEffect(() => {
    sonar('bocina')
    vibrar(200)
  }, [])
  const alternar = (id) => setElegidos((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  return html`
    <${Cuerpo} key="senalar">
      <p class="qn-senalad entra">¡Señalad!</p>
      <${Enunciado} vista=${vista} pequeno />
      <p class="centro suave">Tocad a quien se lleve más dedos. Si hay empate, a todos.</p>
      <${SelectorJugador} jugadores=${jugadores} elegido=${elegidos} alElegir=${alternar} />
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!elegidos.length} alTocar=${() => enviar({ tipo: 'senalados', ids: elegidos })} prueba="senalados">
        ${!elegidos.length ? 'Elegid a alguien' : elegidos.length === 1 ? `Título para ${jugador(elegidos[0]).nombre}` : `Título para ${elegidos.length}`}
      <//>
    <//>`
}

function Voto({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  const [elegido, setElegido] = useState(vista.miVoto)
  useLectura(enVoz(vista.pregunta), { activa: modo === 'sala' && esAnfitrion && vista.peque })
  const conYo = jugadores.map((j) => (j.id === yo.id ? { ...j, nombre: `${j.nombre} (tú)` } : j))
  const votado = vista.miVoto && elegido === vista.miVoto
  return html`
    <${Cuerpo} key="voto">
      <div class="centro pila">
        <${Ronda} vista=${vista} />
        ${modo === 'mesa' && html`<p class="qn-turno">${yo.nombre}, te toca votar</p>`}
      </div>
      <${Enunciado} vista=${vista} pequeno />
      ${(vista.peque || modo === 'sala') && html`<div class="centro"><${BotonVoz} texto=${enVoz(vista.pregunta)} /></div>`}
      <${SelectorJugador} jugadores=${conYo} elegido=${elegido} alElegir=${setElegido} />
      ${modo === 'sala' && html`<${ListaHechos} jugadores=${jugadores} hechos=${vista.hanVotado} />`}
    <//>
    <${Pie}>
      ${votado
        ? html`<p class="centro qn-votado" data-prueba="votado">${elegido === yo.id ? 'Te has votado' : `Has votado a ${jugador(elegido).nombre}`} ✓<br />
            <small>Puedes cambiarlo hasta que voten todos</small></p>`
        : html`<${Boton} grande desactivado=${!elegido} alTocar=${() => enviar({ tipo: 'votar', id: elegido })} prueba="votar">
            ${!elegido ? 'Elige a alguien' : elegido === yo.id ? 'Votarme a mí' : `Votar a ${jugador(elegido).nombre}`}
          <//>`}
      ${modo === 'sala' && esAnfitrion && html`
        <div class="qn-manda">
          <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'otra' })} prueba="otra">Otra pregunta<//>
          <${Boton} tipo="suave" desactivado=${!vista.hanVotado.length} alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación<//>
        </div>
        ${!vista.hanVotado.length && html`<p class="centro suave" data-prueba="sin-votos">Hace falta al menos un voto para cerrar.</p>`}`}
    <//>`
}

/** Las barras salen de menos a más votos, una detrás de otra, y al final el título. */
function Barras({ vista, jugadores, jugador }) {
  const de = (id) => jugadores.filter((j) => vista.votos[j.id] === id)
  const filas = jugadores.map((j) => ({ j, votantes: de(j.id) })).sort((a, b) => a.votantes.length - b.votantes.length)
  const maximo = Math.max(1, ...filas.map((f) => f.votantes.length))
  const paso = Math.min(0.55, 4 / filas.length)
  return {
    espera: filas.length * paso + 0.3,
    barras: html`
      <ul class=${clases('qn-barras', filas.length > 6 && 'qn-barras-densas')} data-prueba="barras">
        ${filas.map(({ j, votantes }, i) => html`
          <li key=${j.id} class=${clases(vista.ganadores.includes(j.id) && 'qn-gana')} style=${{ animationDelay: `${i * paso}s` }}
            data-nombre=${j.nombre} data-votos=${votantes.length}>
            <span class="qn-fila-nombre"><${Avatar} jugador=${j} tamano="s" /><span>${j.nombre}</span></span>
            <span class="qn-hueco">
              <span class="qn-barra" style=${{ width: `${(votantes.length / maximo) * 100}%`, animationDelay: `${i * paso}s` }}></span>
              <span class="qn-votantes">
                ${votantes.map((v) => html`<span class="qn-votante" key=${v.id} style=${{ background: v.color }} role="img" aria-label=${`Voto de ${v.nombre}`}>${v.emoji}</span>`)}
              </span>
            </span>
            <b>${votantes.length}</b>
          </li>`)}
      </ul>`,
  }
}

function Recuento(props) {
  const { vista, yo, jugadores, jugador, enviar, esAnfitrion } = props
  const tres = vista.forma === 'tres'
  const ganadores = vista.ganadores.map(jugador)
  const { barras, espera } = tres ? { barras: null, espera: 0 } : Barras(props)
  const tarjeta = useRef()
  // Cuando acaban de salir las barras, suena y el título queda a la vista aunque haya muchos jugadores.
  useEffect(() => {
    const id = setTimeout(() => {
      sonar(ganadores.length ? 'fanfarria' : 'fallo')
      tarjeta.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }, espera * 1000)
    return () => clearTimeout(id)
  }, [])
  const ultima = vista.ronda >= vista.total
  return html`
    <${Cuerpo} centrado=${tres} key="recuento">
      <${Enunciado} vista=${vista} pequeno />
      ${barras}
      <div class="qn-titulo" ref=${tarjeta} style=${{ animationDelay: `${espera}s` }} data-prueba="titulo">
        ${ganadores.length
          ? html`
              <div class="qn-ganadores">${ganadores.map((j) => html`<${Avatar} key=${j.id} jugador=${j} tamano=${ganadores.length > 2 ? 'm' : 'l'} nombre />`)}</div>
              <p class="qn-se-lleva">${ganadores.length === 1 ? 'se lleva el título' : 'comparten el título'}</p>
              <strong>«${titulo(vista.pregunta)}»</strong>`
          : html`<strong>Nadie ha votado: este título se queda sin dueño.</strong>`}
      </div>
      ${!tres && html`
        <p class="centro" data-prueba="aciertan">
          ${vista.aciertan.length
            ? html`<b>+1 punto</b> para ${enumerar(vista.aciertan.map((id) => jugador(id).nombre))}`
            : 'Esta vez nadie suma punto.'}
        </p>
        <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />`}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">${ultima ? 'Ver los diplomas' : 'Siguiente pregunta'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente.</p>`}
    <//>`
}

function Diplomas({ vista, yo, jugadores, enviar, esAnfitrion }) {
  useEffect(() => sonar('fanfarria'), [])
  const orden = [...jugadores].sort((a, b) => vista.titulos[b.id].length - vista.titulos[a.id].length)
  return html`
    <${Cuerpo} key="diplomas">
      <${Confeti} />
      <h2 class="centro qn-cabecera">🎓 Los diplomas</h2>
      ${orden.map((j) => {
        const suyos = vista.titulos[j.id]
        return html`
          <section class=${clases('qn-diploma', j.id === yo?.id && 'qn-diploma-mio')} key=${j.id} data-nombre=${j.nombre} data-titulos=${suyos.length}>
            <header><${Avatar} jugador=${j} tamano="m" /><div><strong>${j.nombre}</strong><small>${suyos.length ? plural(suyos.length, 'título') : 'Jurado de honor'}</small></div></header>
            ${suyos.length
              ? html`<ul>${suyos.map((t) => html`<li key=${t}>${titulo(t)}</li>`)}</ul>`
              : html`<p>Esta vez, sin título: ¡a la próxima!</p>`}
          </section>`
      })}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="clasificacion">Ver la clasificación<//>`
        : html`<p class="centro suave">Quien dirige la partida abre la clasificación.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar, modo }) {
  return html`
    <${Contador} etiqueta="Preguntas" valor=${opciones.preguntas} min=${5} max=${20} alCambiar=${(preguntas) => cambiar({ preguntas })} prueba="preguntas" />
    ${modo === 'mesa' && html`
      <${Segmentos} etiqueta="Cómo se vota" valor=${opciones.forma} prueba="forma"
        ayuda=${opciones.forma === 'tres' ? 'Señaláis todos a la vez con el dedo' : 'Se pasa el móvil y cada uno vota; hay puntos'}
        opciones=${[{ valor: 'tres', texto: 'A la de tres' }, { valor: 'secreto', texto: 'Voto secreto' }]}
        alCambiar=${(forma) => cambiar({ forma })} />`}`
}
