import { sonar } from '../../nucleo/sonido.js'
import { plural } from '../../nucleo/texto.js'
import {
  Avatar, Aviso, Boton, CampoTexto, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, TextoGrande, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { MAXIMO, motivoNoVale } from './motor.js'

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const adivina = jugadores.find((j) => j.id === vista.adivina)
  const clave = `${vista.fase}-${vista.ronda}-${yo?.id}`
  if (vista.fase === 'escribir' && modo === 'sala' && (yo.id === adivina.id || vista.mia !== null)) {
    const soyYo = yo.id === adivina.id
    return html`
      <${Espera} key=${`${clave}-hecho`} jugadores=${jugadores.filter((j) => j.id !== adivina.id)} hechos=${vista.listos} esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })} titulo=${soyYo ? 'Los demás escriben tus pistas' : undefined}>
        ${soyYo
          ? html`<span class="pu-lupa" aria-hidden="true">🔎</span><${TextoGrande}>Te toca adivinar<//>`
          : html`<p>Tu pista</p><${TextoGrande}>${vista.mia}<//>`}
      <//>`
  }
  const Fase = { escribir: Escribir, adivinar: Adivinar, veredicto: Veredicto, resultado: Resultado }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${props} adivina=${adivina} mio=${yo?.id === adivina.id} />`
}

const Ronda = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda} de ${vista.total}<//>`

const NO_VALE = {
  larga: 'Tiene que ser una sola palabra.',
  familia: 'No vale: se parece demasiado a la palabra secreta.',
}

function Escribir({ vista, adivina, enviar }) {
  const [texto, setTexto] = useState('')
  const motivo = motivoNoVale(texto, vista.palabra)
  const mandar = () => { if (!motivo) enviar({ tipo: 'escribir', texto }) }
  return html`
    <${Cuerpo} key="escribir">
      <div class="pu-cabeza">
        <${Ronda} vista=${vista} />
        <p>${adivina.nombre} tiene que adivinar</p>
        <strong class="pu-palabra" data-prueba="palabra">${vista.palabra}</strong>
      </div>
      <${CampoTexto} etiqueta="Tu pista, de una sola palabra" valor=${texto} alCambiar=${setTexto} alAceptar=${mandar} maximo=${MAXIMO} prueba="pista" />
      ${NO_VALE[motivo]
        ? html`<${Aviso} tipo="error">${NO_VALE[motivo]}<//>`
        : html`<p class="centro suave">Si otra persona escribe la misma, se borran las dos.</p>`}
    <//>
    <${Pie}><${Boton} grande desactivado=${Boolean(motivo)} alTocar=${mandar} prueba="escribir">Dejar esta pista<//><//>`
}

const Pistas = ({ lista, jugadores, tachada }) => html`
  <ul class="pu-pistas">
    ${lista.map(({ de, texto }) => html`
      <li key=${de} class=${clases('pu-pista', tachada && 'pu-tachada')}><${Avatar} jugador=${jugadores.find((j) => j.id === de)} tamano="s" /><b>${texto}</b></li>`)}
  </ul>`

const Borradas = ({ n }) => n > 0 && html`<p class="centro suave" data-prueba="borradas">🧽 ${plural(n, 'pista borrada', 'pistas borradas')} por repetirse</p>`

function Adivinar({ vista, jugadores, adivina, mio, esAnfitrion, enviar }) {
  return html`
    <${Cuerpo} key="adivinar">
      <div class="pu-cabeza">
        <${Ronda} vista=${vista} />
        <${Avatar} jugador=${adivina} tamano="l" />
        <${TextoGrande}>${mio ? '¿Qué palabra es?' : `¿Qué palabra es, ${adivina.nombre}?`}<//>
      </div>
      ${vista.quedan.length ? html`<${Pistas} lista=${vista.quedan} jugadores=${jugadores} />` : html`<p class="centro"><b>¡No ha quedado ninguna pista!</b> Habrá que tirar de imaginación.</p>`}
      <${Borradas} n=${vista.borradas} />
      <p class="centro suave">${mio ? 'Di tu respuesta en voz alta. Solo tienes un intento.' : 'Los demás, ni una mueca.'}</p>
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'ver' })} prueba="ver">Ya lo ha dicho<//>`
        : html`<p class="centro suave">Cuando responda, quien dirige la partida descubre la palabra.</p>`}
    <//>`
}

function Veredicto({ vista, jugadores, adivina, esAnfitrion, enviar }) {
  useEffect(() => { sonar('redoble') }, [])
  const decir = (acierta) => () => enviar({ tipo: 'veredicto', acierta })
  return html`
    <${Cuerpo} key="veredicto">
      <div class="pu-cabeza"><p>La palabra era</p><strong class="pu-palabra entra">${vista.palabra}</strong><h2>¿Ha acertado ${adivina.nombre}?</h2></div>
      <${Pistas} lista=${vista.quedan} jugadores=${jugadores} />
      <${Pistas} lista=${vista.tachadas} jugadores=${jugadores} tachada />
    <//>
    ${esAnfitrion
      ? html`
        <${Pie} fila>
          <${Boton} grande tipo="no" icono="✘" alTocar=${decir(false)} prueba="no">No<//>
          <${Boton} grande tipo="si" icono="✔" alTocar=${decir(true)} prueba="si">Sí<//>
        <//>`
      : html`<${Pie}><p class="centro suave">Lo marca quien dirige la partida.</p><//>`}`
}

function Resultado({ vista, yo, jugadores, adivina, esAnfitrion, enviar }) {
  useEffect(() => { sonar(vista.acierta ? 'fanfarria' : 'fallo') }, [])
  return html`
    <${Cuerpo} key="resultado">
      <div class="pu-cabeza">
        <${Avatar} jugador=${adivina} tamano="m" />
        <${TextoGrande}>${vista.acierta ? `¡Bien, ${adivina.nombre}!` : 'Esta vez no ha salido'}<//>
        <p data-prueba="reparto">${vista.acierta
          ? html`<b>+2</b> para ${adivina.nombre}${vista.quedan.length > 0 && html` y <b>+1</b> para cada pista que ha quedado`}`
          : html`Era <b>${vista.palabra}</b>. Nadie puntúa.`}</p>
      </div>
      <${Pistas} lista=${vista.quedan} jugadores=${jugadores} />
      <${Pistas} lista=${vista.tachadas} jugadores=${jugadores} tachada />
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
    <${Contador} etiqueta="Vueltas" ayuda=${`Cada uno adivina una vez por vuelta: ${plural(opciones.vueltas * jugadores.length, 'ronda')}`}
      valor=${opciones.vueltas} min=${1} max=${3} alCambiar=${(vueltas) => cambiar({ vueltas })} prueba="vueltas" />`
}
