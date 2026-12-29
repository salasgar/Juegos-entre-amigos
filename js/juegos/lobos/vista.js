import { sonar } from '../../nucleo/sonido.js'
import { enumerar, plural } from '../../nucleo/texto.js'
import {
  Avatar, Boton, clases, Confeti, Cronometro, Cuerpo, Ficha, html, Pie, Segmentos, SelectorJugador, TextoGrande, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { lobosPara } from './motor.js'

const PAPELES = {
  lobo: { icono: '🐺', nombre: 'Lobo', eres: 'Eres lobo' },
  vidente: { icono: '🔮', nombre: 'Vidente', eres: 'Eres vidente' },
  guardia: { icono: '🛡️', nombre: 'Guardia', eres: 'Estás de guardia' },
  pueblo: { icono: '🧺', nombre: 'Del pueblo', eres: 'Eres del pueblo' },
}
const TAREAS = {
  asustar: { pide: '¿A quién vais a asustar?', boton: 'Asustar a', hecho: (n) => `Vas a por ${n}.` },
  mirar: { pide: '¿De quién quieres saber la verdad?', boton: 'Mirar a', hecho: () => '' },
  proteger: { pide: '¿A quién proteges esta noche?', boton: 'Proteger a', hecho: (n) => `Esta noche nadie asustará a ${n}.` },
  sospechar: { pide: '¿De quién sospechas?', boton: 'Sospecho de', hecho: (n) => `Ojo con ${n}. Es solo para ti: nadie lo verá.` },
}

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const clave = `${vista.fase}-${vista.noche}-${yo?.id}`
  const vivos = jugadores.filter((j) => vista.vivos.includes(j.id))
  const fuera = yo && !vista.vivos.includes(yo.id)
  const comunes = { ...props, jugador, vivos, fuera }
  const espera = (titulo, dentro) => html`
    <${Espera} key=${`${clave}-espera`} jugadores=${vivos} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${() => enviar({ tipo: 'forzar' })} titulo=${titulo}>${dentro}<//>`
  const mirando = html`<span class="lb-icono" aria-hidden="true">👀</span><p>Ya no juegas: mira sin decir nada.</p>`

  if (vista.fase === 'noche') {
    if (fuera) return espera('Es de noche', mirando)
    if (vista.listos.includes(yo.id)) return espera('Shhh… el pueblo duerme', html`<span class="lb-icono" aria-hidden="true">🌙</span>`)
    return vista.elegido ? html`<${Hecho} key=${`${clave}-hecho`} ...${comunes} />` : html`<${Noche} key=${clave} ...${comunes} />`
  }
  if (vista.fase === 'voto' && modo === 'sala') {
    if (fuera) return espera('El pueblo vota', mirando)
    if (vista.mio) return espera('Esperando a los demás', html`<p>${vista.mio === 'nadie' ? 'Has votado que no se vaya nadie' : `Has votado a ${jugador(vista.mio).nombre}`}</p>`)
  }
  const Fase = { amanecer: Amanecer, debate: Debate, voto: modo === 'mesa' ? VotoMesa : Voto, expulsion: Expulsion, final: Final }[vista.fase]
  return Fase && html`<${Fase} key=${clave} ...${comunes} />`
}

const SigueAnfitrion = ({ esAnfitrion, enviar, children }) => html`
  <${Pie}>${esAnfitrion
    ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${children}<//>`
    : html`<p class="centro suave">Quien dirige la partida sigue cuando estéis todos.</p>`}<//>`

const Papel = ({ vista, jugador, yo }) => {
  const { icono, eres } = PAPELES[vista.papel]
  const otros = vista.manada.filter((id) => id !== yo.id)
  return html`
    <div class="lb-papel" data-prueba="papel" data-papel=${vista.papel}>
      <span aria-hidden="true">${icono}</span>
      <div><strong>${eres}</strong>
        ${vista.papel === 'lobo' && html`<small>${otros.length ? `Con ${enumerar(otros.map((id) => jugador(id).nombre))}` : 'Vas por libre: no hay más lobos'}</small>`}
        ${vista.papel === 'vidente' && html`<small>Cada noche descubres a alguien</small>`}
        ${vista.papel === 'guardia' && html`<small>Proteges a alguien desde la segunda noche</small>`}
        ${vista.papel === 'pueblo' && html`<small>Tu arma es fijarte bien</small>`}
      </div>
    </div>`
}

const Vistos = ({ vistos, jugador }) => vistos.length > 0 && html`
  <ul class="lista-jugadores" data-prueba="vistos">
    ${vistos.map(({ id, lobo }) => html`<li key=${id}><${Avatar} jugador=${jugador(id)} tamano="s" /><span class="lista-nombre">${jugador(id).nombre}</span><b>${lobo ? '🐺' : '👍'}</b></li>`)}
  </ul>`

function Noche({ vista, yo, jugador, vivos, enviar }) {
  const [elegido, setElegido] = useState(null)
  const tarea = TAREAS[vista.tarea]
  const primera = vista.noche === 1
  return html`
    <${Cuerpo} key="noche">
      <div class="lb-cabeza"><${Ficha} icono="🌙">Noche ${vista.noche}<//></div>
      <${Papel} vista=${vista} jugador=${jugador} yo=${yo} />
      <${Vistos} vistos=${vista.vistos} jugador=${jugador} />
      ${vista.manadaElige.map(({ de, a }) => html`<p key=${de} class="centro">${jugador(de).nombre} ha elegido a <b>${jugador(a).nombre}</b>.</p>`)}
      ${primera && vista.papel === 'lobo' && html`<p class="centro suave">Esta noche los lobos no salen: disimula.</p>`}
      <h2 class="centro">${tarea.pide}</h2>
      <${SelectorJugador} jugadores=${vivos.map((j) => (j.id === yo.id ? { ...j, nombre: `${j.nombre} (tú)` } : j))} elegido=${elegido} alElegir=${setElegido} desactivados=${vista.prohibidos} />
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!elegido} alTocar=${() => enviar({ tipo: 'elegir', id: elegido })} prueba="elegir">
        ${elegido ? `${tarea.boton} ${jugador(elegido).nombre}` : 'Elige a alguien'}
      <//>
    <//>`
}

/** La segunda pantalla de la noche la tienen todos, para que nadie tarde más que los demás. */
function Hecho({ vista, jugador, modo, enviar }) {
  const a = jugador(vista.elegido)
  return html`
    <${Cuerpo} centrado key="hecho">
      <${Avatar} jugador=${a} tamano="l" />
      ${vista.tarea === 'mirar'
        ? html`<${TextoGrande}>${vista.esLobo ? `¡${a.nombre} es lobo!` : `${a.nombre} no es lobo`}<//>
            <span class="lb-icono" aria-hidden="true" data-prueba="es-lobo" data-lobo=${vista.esLobo ? 'si' : 'no'}>${vista.esLobo ? '🐺' : '👍'}</span>`
        : html`<${TextoGrande}>${TAREAS[vista.tarea].hecho(a.nombre)}<//>`}
      <p class="suave">${modo === 'mesa' ? 'Pulsa el botón y pasa el móvil, sin poner cara de nada.' : 'Sin poner cara de nada…'}</p>
    <//>
    <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'listo' })} prueba="listo">Buenas noches<//><//>`
}

const quePapel = (papel) => (papel === 'lobo' ? '¡Era lobo!' : { vidente: 'Era vidente', guardia: 'Estaba de guardia', pueblo: 'Era del pueblo' }[papel])

function Sale({ vista }) {
  const { papel } = vista.fuera.find((f) => f.id === vista.sale)
  return html`<p class="lb-era entra" data-prueba="era"><span aria-hidden="true">${PAPELES[papel].icono}</span> ${quePapel(papel)}</p>`
}

function Amanecer({ vista, jugador, esAnfitrion, enviar }) {
  const sale = vista.sale && jugador(vista.sale)
  useEffect(() => { sonar(sale ? 'redoble' : 'acierto') }, [])
  return html`
    <${Cuerpo} centrado key="amanecer">
      <span class="lb-icono" aria-hidden="true">🌅</span>
      <p>Sale el sol y…</p>
      ${sale
        ? html`<${Avatar} jugador=${sale} tamano="xl" /><${TextoGrande}>${sale.nombre} se ha ido del susto<//><${Sale} vista=${vista} />`
        : html`<${TextoGrande}>¡Está todo el mundo!<//><p class="suave">${vista.noche === 1 ? 'La primera noche los lobos no salen, pero ya están entre vosotros.' : 'Esta noche no se ha ido nadie.'}</p>`}
    <//>
    <${SigueAnfitrion} esAnfitrion=${esAnfitrion} enviar=${enviar}>Seguir<//>`
}

function Debate({ vista, vivos, fuera, jugador, yo, modo, esAnfitrion, enviar, reloj }) {
  useEffect(() => { sonar('bocina') }, [])
  const quedan = vista.lobos - vista.fuera.filter((f) => f.papel === 'lobo').length
  const [papel, setPapel] = useState(false)
  return html`
    <${Cuerpo} centrado key="debate">
      <${Ficha} icono="☀️">Día ${vista.noche}<//>
      <${TextoGrande}>¿Quién es lobo?<//>
      <p>Hablad, acusad y defendeos. ${quedan === 1 ? 'Queda 1 lobo' : `Quedan ${quedan} lobos`} en el pueblo.</p>
      ${vista.plazo && html`<${Cronometro} fin=${vista.plazo.fin} total=${vista.plazo.total} reloj=${reloj} tamano="m" />`}
      <ul class="lista-jugadores">${vivos.map((j) => html`<li key=${j.id}><${Avatar} jugador=${j} tamano="s" /><span class="lista-nombre">${j.nombre}</span></li>`)}</ul>
      <${Fuera} vista=${vista} jugador=${jugador} />
      ${modo === 'sala' && !fuera && (papel
        ? html`<${Papel} vista=${vista} jugador=${jugador} yo=${yo} /><${Vistos} vistos=${vista.vistos} jugador=${jugador} />`
        : html`<${Boton} tipo="suave" alTocar=${() => setPapel(true)} prueba="ver-papel">Ver mi papel sin que miren<//>`)}
    <//>
    <${Pie}>${esAnfitrion
      ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'votar' })} prueba="a-votar">A votar<//>`
      : html`<p class="centro suave">${fuera ? 'Ya no juegas: escucha sin decir nada.' : 'Cuando acabéis de hablar, quien dirige la partida abre la votación.'}</p>`}<//>`
}

const Fuera = ({ vista, jugador }) => vista.fuera.length > 0 && html`
  <p class="suave">Ya no están: ${enumerar(vista.fuera.map((f) => `${jugador(f.id).nombre} ${PAPELES[f.papel].icono}`))}</p>`

function VotoMesa({ vivos, enviar }) {
  const [elegido, setElegido] = useState(null)
  return html`
    <${Cuerpo} key="voto">
      <div class="lb-cabeza"><${TextoGrande}>¿A quién echáis?<//>
        <p>A la de tres, señalad todos a la vez. Tocad a quien se lleve más dedos.</p></div>
      <${SelectorJugador} jugadores=${vivos} elegido=${elegido} alElegir=${(id) => setElegido(id === elegido ? null : id)} />
    <//>
    <${Pie}>
      <${Boton} grande tipo=${elegido ? 'principal' : 'secundario'} alTocar=${() => enviar({ tipo: 'echar', id: elegido })} prueba="echar">
        ${elegido ? `Se va ${vivos.find((j) => j.id === elegido).nombre}` : 'Empate: no se va nadie'}
      <//>
    <//>`
}

function Voto({ vista, yo, vivos, esAnfitrion, enviar }) {
  const [elegido, setElegido] = useState(null)
  return html`
    <${Cuerpo} key="voto">
      <div class="lb-cabeza"><${TextoGrande}>¿A quién echas?<//><p class="suave">Si hay empate, no se va nadie.</p></div>
      <${SelectorJugador} jugadores=${vivos.filter((j) => j.id !== yo.id)} elegido=${elegido} alElegir=${setElegido} />
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!elegido} alTocar=${() => enviar({ tipo: 'votar', id: elegido })} prueba="votar">${elegido ? `Votar a ${vivos.find((j) => j.id === elegido).nombre}` : 'Elige a alguien'}<//>
      <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'votar', id: 'nadie' })} prueba="votar-nadie">Que no se vaya nadie<//>
      ${esAnfitrion && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación<//>`}
    <//>`
}

function Expulsion({ vista, jugador, jugadores, esAnfitrion, enviar }) {
  const sale = vista.sale && jugador(vista.sale)
  useEffect(() => { sonar(sale ? 'redoble' : 'tic') }, [])
  const votantes = jugadores.filter((j) => j.id in vista.votos)
  return html`
    <${Cuerpo} centrado key="expulsion">
      ${sale
        ? html`<p>El pueblo ha decidido…</p><${Avatar} jugador=${sale} tamano="xl" /><${TextoGrande}>Se va ${sale.nombre}<//><${Sale} vista=${vista} />`
        : html`<span class="lb-icono" aria-hidden="true">🤷</span><${TextoGrande}>Hoy no se va nadie<//>`}
      ${votantes.length > 0 && html`
        <ul class="lb-votos" data-prueba="votos">
          ${votantes.map((j) => html`<li key=${j.id}>${j.nombre} <span aria-label="ha votado a">→</span> <b>${vista.votos[j.id] === 'nadie' ? 'nadie' : jugador(vista.votos[j.id]).nombre}</b></li>`)}
        </ul>`}
    <//>
    <${SigueAnfitrion} esAnfitrion=${esAnfitrion} enviar=${enviar}>Seguir<//>`
}

function Final({ vista, jugadores, esAnfitrion, enviar }) {
  const lobos = vista.ganan === 'lobos'
  useEffect(() => { sonar('fanfarria') }, [])
  return html`
    <${Cuerpo} key="final">
      <${Confeti} />
      <div class="lb-cabeza"><span class="lb-icono" aria-hidden="true">${lobos ? '🐺' : '🎉'}</span>
        <${TextoGrande}>${lobos ? '¡Ganan los lobos!' : '¡Gana el pueblo!'}<//>
        <p class="suave">${lobos ? 'Ya son tantos como los demás.' : 'No queda ni un lobo.'}</p></div>
      <ul class="lb-papeles" data-prueba="papeles">
        ${jugadores.map((j) => {
          const papel = vista.papeles[j.id]
          return html`
            <li key=${j.id} class=${clases((papel === 'lobo') === lobos && 'lb-gana')} data-nombre=${j.nombre} data-papel=${papel}>
              <${Avatar} jugador=${j} tamano="s" /><span>${j.nombre}</span><b>${PAPELES[papel].icono} ${PAPELES[papel].nombre}</b></li>`
        })}
      </ul>
    <//>
    <${SigueAnfitrion} esAnfitrion=${esAnfitrion} enviar=${enviar}>Ver la clasificación<//>`
}

export function Opciones({ opciones, cambiar, jugadores }) {
  const lobos = lobosPara(jugadores.length)
  return html`
    <p class="lb-reparto">Con ${jugadores.length}: 🐺 ${plural(lobos, 'lobo')}, 🔮 1 vidente, 🛡️ 1 guardia y 🧺 ${jugadores.length - lobos - 2} del pueblo.</p>
    <${Segmentos} etiqueta="Tiempo para hablar cada día" valor=${opciones.debate} prueba="debate" alCambiar=${(debate) => cambiar({ debate })}
      opciones=${[{ valor: 2, texto: '2 min' }, { valor: 3, texto: '3 min' }, { valor: 5, texto: '5 min' }, { valor: 0, texto: 'Sin límite' }]} />`
}
