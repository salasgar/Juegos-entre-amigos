import { sonar } from '../../nucleo/sonido.js'
import { enumerar, plural, separarEmoji } from '../../nucleo/texto.js'
import {
  Avatar, Boton, BotonVoz, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, useEffect, useLectura,
} from '../../ui/componentes.js'
import { QuienAcierta } from '../../ui/aciertos.js'
import { Espera } from '../../ui/espera.js'

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const prota = jugadores.find((j) => j.id === vista.prota)
  const clave = `${vista.fase}-${vista.ronda}-${yo?.id}`
  if (vista.fase === 'elegir' && modo === 'sala' && vista.mia !== null) {
    return html`
      <${Espera} key=${`${clave}-hecho`} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${() => enviar({ tipo: 'forzar' })}>
        <p>${yo.id === prota.id ? 'Prefieres' : `Crees que ${prota.nombre} prefiere`}</p>
        <${Opcion} texto=${vista.dilema[vista.mia]} />
      <//>`
  }
  const Fase = { elegir: Elegir, adivinar: Adivinar, apuntar: Apuntar, resultado: Resultado }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${props} prota=${prota} />`
}

const Ronda = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda} de ${vista.total}<//>`
const enVoz = ([a, b]) => `${separarEmoji(a).texto}, o ${separarEmoji(b).texto}`

function Opcion({ texto, marcada, apagada, alTocar, prueba }) {
  const { emoji, texto: t } = separarEmoji(texto)
  const dentro = html`<i aria-hidden="true">${emoji}</i><b>${t}</b>`
  const clase = clases('pf-opcion', marcada && 'pf-marcada', apagada && 'pf-apagada')
  return alTocar
    ? html`<button type="button" class=${clase} onClick=${() => { sonar('toque'); alTocar() }} data-prueba=${prueba}>${dentro}</button>`
    : html`<div class=${clase} data-prueba=${prueba}>${dentro}</div>`
}

function Elegir({ vista, yo, prota, modo, esAnfitrion, enviar }) {
  const mio = yo.id === prota.id
  return html`
    <${Cuerpo} centrado key="elegir">
      <${Ronda} vista=${vista} />
      ${!mio && html`<${Avatar} jugador=${prota} tamano="m" />`}
      <h2 class="pf-pregunta">${mio ? `${yo.nombre}, ¿tú qué prefieres?` : `¿Qué crees que prefiere ${prota.nombre}?`}</h2>
      ${vista.dilema.map((o, i) => html`<${Opcion} key=${i} texto=${o} alTocar=${() => enviar({ tipo: 'elegir', opcion: i })} prueba=${`opcion-${i}`} />`)}
      <${BotonVoz} texto=${enVoz(vista.dilema)} />
      ${mio && html`<p class="suave">${modo === 'mesa' ? 'Elige en secreto: después, los demás lo adivinan.' : 'Los demás están adivinando lo que vas a elegir.'}</p>`}
    <//>
    ${(mio || (modo === 'sala' && esAnfitrion)) && html`
      <${Pie}>
        ${mio && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'otra' })} prueba="otra">Me da igual: otra pregunta<//>`}
        ${modo === 'sala' && esAnfitrion && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Seguir sin esperar<//>`}
      <//>`}`
}

function Adivinar({ vista, prota, enviar }) {
  useLectura(`¿Qué prefiere ${prota.nombre}? ${enVoz(vista.dilema)}`)
  return html`
    <${Cuerpo} centrado key="adivinar">
      <${Ronda} vista=${vista} />
      <h2 class="pf-pregunta">¿Qué prefiere ${prota.nombre}?</h2>
      <div class="pf-dedo"><span aria-hidden="true">👆</span><${Opcion} texto=${vista.dilema[0]} /></div>
      <div class="pf-dedo"><span aria-hidden="true">👇</span><${Opcion} texto=${vista.dilema[1]} /></div>
      <p>A la de tres, todos a la vez: dedo <b>arriba</b> o dedo <b>abajo</b>.</p>
    <//>
    <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'ver' })} prueba="ver">Ver qué ha elegido<//><//>`
}

function Apuntar({ vista, prota, jugadores, enviar }) {
  useEffect(() => { sonar('redoble') }, [])
  return html`
    <${QuienAcierta} jugadores=${jugadores.filter((j) => j.id !== prota.id)} alAceptar=${(ids) => enviar({ tipo: 'aciertan', ids })}>
      <p class="centro pf-pregunta">${prota.nombre} prefiere <span aria-hidden="true">${vista.eleccion ? '👇' : '👆'}</span></p>
      <div class="pf-solo entra"><${Opcion} texto=${vista.dilema[vista.eleccion]} marcada prueba="eleccion" /></div>
    <//>`
}

function Resultado({ vista, yo, prota, jugadores, esAnfitrion, enviar }) {
  const { aciertan } = vista
  useEffect(() => { sonar(aciertan.length ? 'acierto' : 'fallo') }, [])
  return html`
    <${Cuerpo} key="resultado">
      <div class="pf-cabeza">
        <${Avatar} jugador=${prota} tamano="l" />
        <h2>${prota.nombre} prefiere</h2>
        ${vista.dilema.map((o, i) => html`<${Opcion} key=${i} texto=${o} marcada=${i === vista.eleccion} apagada=${i !== vista.eleccion} prueba=${i === vista.eleccion ? 'eleccion' : undefined} />`)}
        <p data-prueba="aciertan">${aciertan.length
          ? html`<b>+1 punto</b> para ${enumerar(aciertan.map((id) => jugadores.find((j) => j.id === id).nombre))}`
          : `¡Nadie lo ha visto venir!`}</p>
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
    <${Contador} etiqueta="Vueltas" ayuda=${`Cada uno es protagonista una vez por vuelta: ${plural(opciones.vueltas * jugadores.length, 'ronda')}`}
      valor=${opciones.vueltas} min=${1} max=${5} alCambiar=${(vueltas) => cambiar({ vueltas })} prueba="vueltas" />`
}
