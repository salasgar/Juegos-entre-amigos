import { sonar } from '../../nucleo/sonido.js'
import { enumerar } from '../../nucleo/texto.js'
import {
  Avatar, Boton, BotonVoz, CampoTexto, clases, Contador, Cronometro, Cuerpo, Ficha, html, Marcador, Pie, Segmentos, TextoGrande, useEffect,
  useLectura, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'

export function Vista(props) {
  const { vista, yo, modo, jugadores, esAnfitrion, enviar } = props
  const clave = `${vista.fase}-${vista.ronda}-${yo?.id}`
  if (vista.fase === 'responder' && modo === 'sala' && vista.mia !== null) {
    return html`
      <${Espera} key=${`${clave}-hecho`} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${() => enviar({ tipo: 'forzar' })}>
        <p>Has dicho</p><${TextoGrande}>${cifra(vista, vista.mia)}<//>
      <//>`
  }
  const Fase = { pregunta: Pregunta, mirar: Mirar, responder: Responder, resultado: Resultado }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${props} />`
}

const esAno = (vista) => !vista.dibujo && /^¿En qué año/.test(vista.p)
/** Los años, sin separar los miles; lo demás, a la española (12 756). */
const cifra = (vista, n) => (esAno(vista) || n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0'))

const Ronda = ({ vista }) => html`<${Ficha}>Pregunta ${vista.ronda} de ${vista.total}<//>`

function Pregunta({ vista, enviar, esAnfitrion }) {
  const contar = Boolean(vista.dibujo)
  useLectura(contar ? '¡Preparados! Vais a ver un montón de dibujos. ¿Cuántos hay?' : vista.p, { activa: esAnfitrion && vista.peque })
  return html`
    <${Cuerpo} centrado key="pregunta">
      <${Ronda} vista=${vista} />
      ${contar
        ? html`
          <span class="oj-dibujo" aria-hidden="true">${vista.dibujo}</span>
          <${TextoGrande}>¿Cuántos hay?<//>
          <p>Solo se verán <b>${vista.segundos} segundos</b>. ¡Que mire todo el mundo!</p>`
        : html`<${TextoGrande}>${vista.p}<//><${BotonVoz} texto=${vista.p} /><p class="suave">Pensad vuestro número sin decirlo.</p>`}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="empezar-pregunta">${contar ? '¡A mirar!' : 'A responder'}<//>`
        : html`<p class="centro suave">Atención: empieza en cuanto lo diga quien dirige la partida.</p>`}
    <//>`
}

const Nube = ({ vista }) => html`
  <div class="oj-nube" style=${{ '--lado': vista.nube.lado }} role="img" aria-label="Un montón de dibujos" data-prueba="nube">
    ${vista.nube.puntos.map(([x, y], i) => html`<span key=${i} style=${{ left: `${x}%`, top: `${y}%` }}>${vista.dibujo}</span>`)}
  </div>`

const Mirar = ({ vista, reloj }) => html`
  <${Cuerpo} centrado key="mirar">
    <${Nube} vista=${vista} />
    <${Cronometro} fin=${vista.plazo.fin} total=${vista.plazo.total} reloj=${reloj} tamano="s" />
  <//>`

function Responder({ vista, yo, modo, enviar }) {
  const [texto, setTexto] = useState('')
  const n = /^\d{1,7}$/.test(texto) ? Number(texto) : null
  const mandar = () => { if (n !== null) enviar({ tipo: 'responder', n }) }
  return html`
    <${Cuerpo} key="responder">
      <div class="oj-cabeza">
        <${Ronda} vista=${vista} />
        ${modo === 'mesa' && html`<p class="oj-turno">${yo.nombre}, ¿tú qué dices?</p>`}
        ${vista.dibujo && html`<span class="oj-dibujo oj-dibujo-s" aria-hidden="true">${vista.dibujo}</span>`}
        <${TextoGrande}>${vista.p}<//>
        ${!vista.dibujo && html`<${BotonVoz} texto=${vista.p} />`}
      </div>
      ${vista.tope
        ? html`
          <div class="oj-numeros" role="group" aria-label="Tu número">
            ${Array.from({ length: vista.tope }, (_, i) => String(i + 1)).map((t) => html`
              <button type="button" key=${t} aria-pressed=${texto === t ? 'true' : 'false'} data-prueba=${`n-${t}`}
                onClick=${() => { sonar('toque'); setTexto(t) }}>${t}</button>`)}
          </div>`
        : html`
          <${CampoTexto} etiqueta=${esAno(vista) ? 'Tu año' : vista.u ? `Tu número (${vista.u})` : 'Tu número'} valor=${texto} modo="numeric" maximo=${7}
            alCambiar=${(t) => setTexto(t.replace(/\D/g, ''))} alAceptar=${mandar} prueba="numero" />`}
    <//>
    <${Pie}><${Boton} grande desactivado=${n === null} alTocar=${mandar} prueba="responder">${n === null ? 'Tu número' : `Digo ${cifra(vista, n)}`}<//><//>`
}

function Resultado({ vista, yo, jugadores, esAnfitrion, enviar }) {
  const ganan = jugadores.filter((j) => j.id in vista.ganan)
  const clavado = Object.values(vista.ganan).includes(3)
  useEffect(() => { sonar(clavado ? 'fanfarria' : ganan.length ? 'acierto' : 'fallo') }, [])
  const filas = jugadores.filter((j) => j.id in vista.respuestas)
    .sort((a, b) => Math.abs(vista.respuestas[a.id] - vista.r) - Math.abs(vista.respuestas[b.id] - vista.r))
  return html`
    <${Cuerpo} key="resultado">
      <div class="oj-cabeza">
        <p class="suave">${vista.p}</p>
        ${vista.nube && html`<${Nube} vista=${vista} />`}
        <p class="oj-respuesta" data-prueba="solucion"><b>${cifra(vista, vista.r)}</b> ${vista.u}</p>
        ${vista.e && html`<p class="suave">${vista.e}</p>`}
        <p data-prueba="ganan"><b>${ganan.length === 0
          ? 'Nadie ha contestado.'
          : `${clavado ? '¡Clavado! 3' : '2'} puntos para ${enumerar(ganan.map((j) => j.nombre))}`}</b></p>
      </div>
      <ul class="oj-filas">
        ${filas.map((j) => html`
          <li key=${j.id} class=${clases(j.id in vista.ganan && 'oj-gana')}>
            <${Avatar} jugador=${j} tamano="s" /><span>${j.nombre}</span><b>${cifra(vista, vista.respuestas[j.id])}</b>
          </li>`)}
      </ul>
      <h3 class="centro">Así vais</h3>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${vista.ronda >= vista.total ? 'Ver la clasificación' : 'Siguiente pregunta'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar, jugadores }) {
  const peque = jugadores.some((j) => j.nivel === 1)
  return html`
    <${Contador} etiqueta="Preguntas" valor=${opciones.preguntas} min=${3} max=${20} alCambiar=${(preguntas) => cambiar({ preguntas })} prueba="preguntas" />
    ${peque
      ? html`<p class="suave">Juega algún peque: todas serán de contar dibujos.</p>`
      : html`
        <${Segmentos} etiqueta="De qué" valor=${opciones.tipo} prueba="tipo" alCambiar=${(tipo) => cambiar({ tipo })}
          opciones=${[{ valor: 'mezcla', texto: 'Mezcla' }, { valor: 'contar', texto: 'Contar' }, { valor: 'datos', texto: 'Datos' }]} />`}`
}
