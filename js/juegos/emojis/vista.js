import { PALETA } from '../../../datos/emojis.js'
import { sonar } from '../../nucleo/sonido.js'
import { enumerar, plural } from '../../nucleo/texto.js'
import {
  Avatar, Boton, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, SelectorJugador, TextoGrande, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { MAXIMO } from './motor.js'

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const autor = jugadores.find((j) => j.id === vista.autor)
  const clave = `${vista.fase}-${vista.ronda}-${yo?.id}`
  const mio = yo?.id === autor.id
  if (vista.fase === 'componer' && !mio) return html`<${EsperaEmojis} key=${clave} ...${props} autor=${autor} />`
  if (vista.fase === 'adivinar' && modo === 'sala' && (mio || vista.mia !== null)) {
    return html`
      <${Espera} key=${`${clave}-hecho`} jugadores=${jugadores.filter((j) => j.id !== autor.id)} hechos=${vista.listos} esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Tira} emojis=${vista.emojis} />
        ${!mio && html`<p>Has dicho <b>${vista.opciones[vista.mia]}</b></p>`}
      <//>`
  }
  const Fase = { componer: Componer, adivinar: Adivinar, resultado: Resultado }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${props} autor=${autor} />`
}

const Ronda = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda} de ${vista.total}<//>`
const Tira = ({ emojis }) => html`<p class=${clases('em-tira', emojis.length > 4 && 'em-tira-larga')} data-prueba="tira">${emojis.map((e, i) => html`<span key=${i}>${e}</span>`)}</p>`

function EsperaEmojis({ vista, autor, esAnfitrion, enviar }) {
  return html`
    <${Cuerpo} centrado key="espera">
      <${Ronda} vista=${vista} />
      <${Avatar} jugador=${autor} tamano="l" nombre />
      <h2>está buscando emojis</h2>
      <${Ficha} color="#FFD84D">${vista.clase}<//>
    <//>
    ${esAnfitrion && html`<${Pie}><${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Saltar esta ronda<//><//>`}`
}

function Componer({ vista, enviar }) {
  const [emojis, setEmojis] = useState([])
  const poner = (e) => {
    sonar('toque')
    setEmojis((v) => (v.length < MAXIMO ? [...v, e] : v))
  }
  return html`
    <div class="em-arriba">
      <${Ficha} color="#FFD84D">${vista.clase}<//>
      <strong class="em-titulo" data-prueba="titulo">${vista.titulo}</strong>
      <div class="em-huecos" data-prueba="huecos">
        ${Array.from({ length: MAXIMO }, (_, i) => html`
          <button type="button" key=${i} disabled=${!emojis[i]} aria-label=${emojis[i] ? `Quitar ${emojis[i]}` : 'Hueco vacío'}
            onClick=${() => setEmojis((v) => v.filter((_, k) => k !== i))}>${emojis[i] ?? ''}</button>`)}
      </div>
    </div>
    <${Cuerpo} key="componer">
      <div class="em-paleta">
        ${PALETA.map((e) => html`<button type="button" key=${e} disabled=${emojis.length >= MAXIMO} onClick=${() => poner(e)} data-emoji=${e}>${e}</button>`)}
      </div>
    <//>
    <${Pie}>
      <${Boton} desactivado=${!emojis.length} alTocar=${() => enviar({ tipo: 'enviar', emojis })} prueba="enviar">${emojis.length ? '¡Ahí va!' : `De 1 a ${MAXIMO} emojis`}<//>
      <${Boton} tipo="suave" alTocar=${() => { setEmojis([]); enviar({ tipo: 'otro' }) }} prueba="otro">No me lo sé: otro título<//>
    <//>`
}

function Adivinar({ vista, autor, jugadores, modo, enviar }) {
  const cabeza = html`
    <div class="em-cabeza">
      <${Ronda} vista=${vista} />
      <p>${autor.nombre} cuenta… <b>${vista.clase.toLowerCase()}</b></p>
      <${Tira} emojis=${vista.emojis} />
    </div>`
  if (modo === 'sala') {
    return html`
      <${Cuerpo} key="adivinar">
        ${cabeza}
        <div class="em-opciones">
          ${vista.opciones.map((t, i) => html`<${Boton} key=${t} tipo="secundario" alTocar=${() => enviar({ tipo: 'responder', i })} prueba=${`opcion-${i}`}>${t}<//>`)}
        </div>
      <//>`
  }
  return html`
    <${Cuerpo} key="adivinar">
      ${cabeza}
      <p class="centro">Decidlo en voz alta. <b>Tocad a quien lo diga primero:</b></p>
      <${SelectorJugador} jugadores=${jugadores.filter((j) => j.id !== autor.id)} alElegir=${(id) => enviar({ tipo: 'acierta', id })} />
    <//>
    <${Pie}><${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'acierta', id: null })} prueba="nadie">Nos rendimos<//><//>`
}

function Resultado({ vista, yo, autor, jugadores, esAnfitrion, enviar }) {
  const { aciertan } = vista
  useEffect(() => { sonar(aciertan.length ? 'fanfarria' : 'fallo') }, [])
  return html`
    <${Cuerpo} key="resultado">
      <div class="em-cabeza">
        <${Tira} emojis=${vista.emojis} />
        <${TextoGrande}>${vista.titulo}<//>
        <p data-prueba="reparto">${aciertan.length
          ? html`<b>+2</b> para ${enumerar(aciertan.map((id) => jugadores.find((j) => j.id === id).nombre))} y <b>+${Math.min(3, aciertan.length)}</b> para ${autor.nombre}`
          : 'No lo ha acertado nadie.'}</p>
      </div>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${vista.ronda >= vista.total ? 'Ver la clasificación' : 'Siguiente ronda'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar, jugadores }) {
  return html`
    <${Contador} etiqueta="Vueltas" ayuda=${`Cada uno pone emojis una vez por vuelta: ${plural(opciones.vueltas * jugadores.length, 'ronda')}`}
      valor=${opciones.vueltas} min=${1} max=${4} alCambiar=${(vueltas) => cambiar({ vueltas })} prueba="vueltas" />`
}
