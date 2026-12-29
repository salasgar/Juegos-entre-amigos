import { sonar } from '../../nucleo/sonido.js'
import { enumerar, plural } from '../../nucleo/texto.js'
import {
  Avatar, Boton, CampoTexto, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, useEffect, useState,
} from '../../ui/componentes.js'
import { QuienAcierta } from '../../ui/aciertos.js'
import { Espera } from '../../ui/espera.js'
import { MAXIMO } from './motor.js'

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const autor = jugadores.find((j) => j.id === vista.autor)
  const clave = `${vista.fase}-${vista.ronda}-${vista.turno}-${yo?.id}`
  const forzar = () => enviar({ tipo: 'forzar' })
  if (vista.fase === 'escribir' && modo === 'sala' && vista.listos.includes(yo.id)) {
    return html`<${Espera} key=${`${clave}-hecho`} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${forzar}><p>Tus tres frases ya están. Ve pensando cómo disimular.</p><//>`
  }
  if (vista.fase === 'votar' && modo === 'sala' && (yo.id === autor.id || vista.mio !== null)) {
    return html`
      <${Espera} key=${`${clave}-hecho`} jugadores=${jugadores.filter((j) => j.id !== autor.id)} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${forzar}
        titulo=${yo.id === autor.id ? 'Te están juzgando: disimula' : 'Esperando a los demás'}>
        <${Frases} vista=${vista} marcada=${vista.mio} />
      <//>`
  }
  const Fase = { escribir: Escribir, votar: Votar, apuntar: Apuntar, resultado: Resultado }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${props} autor=${autor} />`
}

const Turno = ({ vista }) => html`<${Ficha}>${vista.turno} de ${vista.turnos}<//>`

function Escribir({ vista, yo, modo, enviar }) {
  const [una, setUna] = useState('')
  const [otra, setOtra] = useState('')
  const [trola, setTrola] = useState('')
  const listas = [una, otra, trola].every((t) => t.trim())
  return html`
    <${Cuerpo} key="escribir">
      <h2 class="centro">${modo === 'mesa' ? `${yo.nombre}, cuenta` : 'Cuenta'} tres cosas de ti</h2>
      <${CampoTexto} etiqueta="✅ Una verdad" valor=${una} alCambiar=${setUna} maximo=${MAXIMO} prueba="verdad-1" />
      <${CampoTexto} etiqueta="✅ Otra verdad" valor=${otra} alCambiar=${setOtra} maximo=${MAXIMO} prueba="verdad-2" />
      <${CampoTexto} etiqueta="🤥 La trola" valor=${trola} alCambiar=${setTrola} maximo=${MAXIMO} prueba="trola" />
      <div class="vt-ideas"><b>¿No se te ocurre nada?</b><ul>${vista.ideas.map((i) => html`<li key=${i}>${i}</li>`)}</ul></div>
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!listas} alTocar=${() => enviar({ tipo: 'escribir', verdades: [una, otra], trola })} prueba="escribir">
        ${listas ? '¡Listo!' : 'Rellena las tres'}
      <//>
    <//>`
}

const Frases = ({ vista, marcada = null, trola = null, alTocar }) => html`
  <ol class="vt-frases" data-prueba="frases">
    ${vista.textos.map((t, i) => {
      const clase = clases('vt-frase', marcada === i && 'vt-marcada', trola !== null && (trola === i ? 'vt-trola' : 'vt-verdad'))
      const dentro = html`<b>${i + 1}</b><span>${t}</span>${trola !== null && html`<i aria-label=${trola === i ? 'Trola' : 'Verdad'}>${trola === i ? '🤥' : '✅'}</i>`}`
      return html`<li key=${i}>${alTocar
        ? html`<button type="button" class=${clase} aria-pressed=${marcada === i ? 'true' : 'false'} onClick=${() => { sonar('toque'); alTocar(i) }} data-prueba=${`frase-${i}`}>${dentro}</button>`
        : html`<div class=${clase}>${dentro}</div>`}</li>`
    })}
  </ol>`

function Votar({ vista, autor, modo, enviar }) {
  const [elegida, setElegida] = useState(null)
  const mesa = modo === 'mesa'
  return html`
    <${Cuerpo} key="votar">
      <div class="vt-cabeza"><${Turno} vista=${vista} /><${Avatar} jugador=${autor} tamano="l" /><h2>¿Cuál es la trola de ${autor.nombre}?</h2></div>
      <${Frases} vista=${vista} marcada=${elegida} alTocar=${mesa ? undefined : setElegida} />
      <p class="centro suave">${mesa ? 'Preguntad lo que queráis. Luego, a la de tres, enseñad todos a la vez uno, dos o tres dedos.' : 'Podéis preguntarle lo que queráis antes de votar.'}</p>
    <//>
    <${Pie}>
      ${mesa
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'ver' })} prueba="ver">Descubrir la trola<//>`
        : html`<${Boton} grande desactivado=${elegida === null} alTocar=${() => enviar({ tipo: 'votar', i: elegida })} prueba="votar">${elegida === null ? 'Elige una' : `La trola es la ${elegida + 1}`}<//>`}
    <//>`
}

function Apuntar({ vista, autor, jugadores, enviar }) {
  useEffect(() => { sonar('redoble') }, [])
  return html`
    <${QuienAcierta} jugadores=${jugadores.filter((j) => j.id !== autor.id)} alAceptar=${(ids) => enviar({ tipo: 'aciertan', ids })}>
      <h2 class="centro">La trola de ${autor.nombre} era la ${vista.trola + 1}</h2>
      <${Frases} vista=${vista} trola=${vista.trola} />
    <//>`
}

function Resultado({ vista, yo, autor, jugadores, esAnfitrion, enviar }) {
  const { aciertan, enganados } = vista
  useEffect(() => { sonar(aciertan.length ? 'acierto' : 'fanfarria') }, [])
  const ultimo = vista.turno === vista.turnos && vista.ronda === vista.rondas
  return html`
    <${Cuerpo} key="resultado">
      <div class="vt-cabeza"><${Avatar} jugador=${autor} tamano="m" /><h2>La trola de ${autor.nombre} era la ${vista.trola + 1}</h2></div>
      <${Frases} vista=${vista} trola=${vista.trola} />
      <div class="vt-cabeza" data-prueba="reparto">
        ${aciertan.length > 0 && html`<p><b>+1 punto</b> para ${enumerar(aciertan.map((id) => jugadores.find((j) => j.id === id).nombre))}</p>`}
        ${enganados > 0 && html`<p><b>+${plural(enganados, 'punto')}</b> para ${autor.nombre}, por engañar a ${plural(enganados, 'persona')}</p>`}
        ${!aciertan.length && !enganados && html`<p>Nadie ha votado.</p>`}
      </div>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${ultimo ? 'Ver la clasificación' : 'Seguir'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a lo siguiente.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Contador} etiqueta="Rondas" ayuda="En cada una, todos escriben tres frases nuevas" valor=${opciones.rondas} min=${1} max=${3}
      alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`
}
