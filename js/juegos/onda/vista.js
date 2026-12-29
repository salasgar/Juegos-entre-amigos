import { sonar } from '../../nucleo/sonido.js'
import { plural, separarEmoji } from '../../nucleo/texto.js'
import {
  Avatar, Boton, BotonVoz, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, TextoGrande, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { FRANJAS } from './motor.js'

export function Vista(props) {
  const { vista, yo, jugadores, modo, esAnfitrion, enviar } = props
  const guia = jugadores.find((j) => j.id === vista.guia)
  const clave = `${vista.fase}-${vista.ronda}-${yo?.id}`
  const comunes = { ...props, guia }
  if (vista.fase === 'resultado') return html`<${Resultado} key=${clave} ...${comunes} />`
  if (vista.fase === 'pista') return yo.id === vista.guia ? html`<${Pista} key=${clave} ...${comunes} />` : html`<${EsperaPista} key=${clave} ...${comunes} />`
  if (vista.fase !== 'marcar') return null
  if (modo === 'sala' && (yo.id === vista.guia || vista.listos.includes(yo.id))) {
    return html`
      <${Espera} key=${clave} jugadores=${jugadores.filter((j) => j.id !== vista.guia)} hechos=${vista.listos} esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Escala} vista=${vista} objetivo=${vista.objetivo} marcas=${vista.miMarca === null ? [] : [{ jugador: yo, valor: vista.miMarca }]} />
      <//>`
  }
  return html`<${Marcar} key=${clave} ...${comunes} />`
}

const Ronda = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda} de ${vista.total}<//>`
const enVoz = ([a, b]) => `De ${separarEmoji(a).texto}, a ${separarEmoji(b).texto}`

/** La escala con sus extremos; si se sabe, el punto con sus franjas; y las marcas, repartidas en filas para que no se tapen. */
function Escala({ vista, objetivo = null, marcas = [], children }) {
  const filas = []
  const colocadas = [...marcas].sort((a, b) => a.valor - b.valor).map((m) => {
    let fila = filas.findIndex((ultimo) => m.valor - ultimo >= 13)
    if (fila < 0) fila = filas.length
    filas[fila] = m.valor
    return { ...m, fila }
  })
  const extremo = (texto, lado) => {
    const { emoji, texto: t } = separarEmoji(texto)
    return html`<span class=${`on-extremo on-${lado}`}>${emoji && html`<i aria-hidden="true">${emoji}</i>`}<b>${t}</b></span>`
  }
  return html`
    <div class="on-escala" data-prueba="escala">
      <div class="on-extremos">${extremo(vista.escala[0], 'a')}${extremo(vista.escala[1], 'b')}</div>
      <div class="on-margen">
        ${colocadas.length > 0 && html`
          <div class="on-marcas" style=${{ height: `${filas.length * 38 + 6}px` }}>
            ${colocadas.map(({ jugador, valor, fila }) => html`
              <span key=${jugador.id} class="on-marca" style=${{ left: `${valor}%`, bottom: `${fila * 38 + 6}px`, '--alto': `${fila * 38 + 8}px`, '--color': jugador.color }}
                data-nombre=${jugador.nombre} data-valor=${valor}><${Avatar} jugador=${jugador} tamano="s" /></span>`)}
          </div>`}
        <div class="on-barra">
          ${objetivo !== null && html`
            ${[...FRANJAS].reverse().map(([ancho, puntos]) => {
              const desde = Math.max(0, objetivo - ancho)
              return html`<span key=${puntos} class=${`on-franja on-franja-${puntos}`} style=${{ left: `${desde}%`, width: `${Math.min(100, objetivo + ancho) - desde}%` }} />`
            })}
            <span class="on-punto" style=${{ left: `${objetivo}%` }} data-prueba="punto" data-valor=${objetivo} />`}
          ${children}
        </div>
      </div>
    </div>`
}

function Pista({ vista, modo, enviar }) {
  return html`
    <${Cuerpo} centrado key="pista">
      <${Ronda} vista=${vista} />
      <${TextoGrande}>Te toca guiar<//>
      <${Escala} vista=${vista} objetivo=${vista.objetivo} />
      ${vista.peque && html`<${BotonVoz} texto=${enVoz(vista.escala)} />`}
      <p>Piensa algo que caiga <b>justo en la raya</b>${modo === 'mesa' ? '. Cuando lo tengas, pulsa el botón y dilo en voz alta.' : ' y dilo en voz alta.'}</p>
      <p class="suave">Ni números ni las palabras de la escala.</p>
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'lista' })} prueba="lista">${modo === 'mesa' ? 'Ya la tengo' : 'Ya la he dicho'}<//>
      <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'otra' })} prueba="otra">No se me ocurre nada: otra escala<//>
    <//>`
}

function EsperaPista({ vista, guia, esAnfitrion, enviar }) {
  return html`
    <${Cuerpo} centrado key="espera-pista">
      <${Ronda} vista=${vista} />
      <${Avatar} jugador=${guia} tamano="l" nombre />
      <h2>está pensando una pista</h2>
      <${Escala} vista=${vista} />
    <//>
    ${esAnfitrion && html`<${Pie}><${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Saltar esta ronda<//><//>`}`
}

function Marcar({ vista, yo, guia, modo, enviar }) {
  const [valor, setValor] = useState(50)
  return html`
    <${Cuerpo} centrado key="marcar">
      ${modo === 'mesa'
        ? html`<${Avatar} jugador=${yo} tamano="l" /><${TextoGrande}>Te toca, ${yo.nombre}<//>`
        : html`<${Ronda} vista=${vista} /><${TextoGrande}>¿Dónde cae?<//>`}
      <p>Mueve tu marca hasta donde cae la pista de <b>${guia.nombre}</b>.</p>
      <${Escala} vista=${vista}>
        <input type="range" class="on-mando" min="0" max="100" value=${valor} aria-label=${enVoz(vista.escala)} data-prueba="mando"
          style=${{ '--color': yo.color }} onInput=${(e) => setValor(Number(e.currentTarget.value))} />
      <//>
      ${vista.peque && html`<${BotonVoz} texto=${enVoz(vista.escala)} />`}
    <//>
    <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'marcar', valor })} prueba="marcar">Aquí<//><//>`
}

function Resultado({ vista, yo, guia, jugadores, esAnfitrion, enviar }) {
  const marcas = jugadores.filter((j) => j.id in vista.marcas).map((jugador) => ({ jugador, valor: vista.marcas[jugador.id] }))
  const clavadas = marcas.filter(({ jugador }) => vista.ganan[jugador.id] === 3)
  useEffect(() => { sonar(clavadas.length ? 'fanfarria' : 'acierto') }, [])
  return html`
    <${Cuerpo} key="resultado">
      <div class="on-cabeza"><${Ronda} vista=${vista} />
        <${TextoGrande}>${clavadas.length === 0 ? (marcas.some(({ jugador }) => vista.ganan[jugador.id]) ? '¡Uy, casi!' : '¡Qué lejos!') : clavadas.length === 1 ? `¡${clavadas[0].jugador.nombre} lo clava!` : `¡Lo clavan ${clavadas.length}!`}<//></div>
      <${Escala} vista=${vista} objetivo=${vista.objetivo} marcas=${marcas} />
      <ul class="lista-jugadores" data-prueba="ganan">
        ${jugadores.filter((j) => j.id in vista.ganan).map((j) => html`
          <li key=${j.id} class=${clases(j.id === yo?.id && 'activo')}><${Avatar} jugador=${j} tamano="s" /><span class="lista-nombre">${j.nombre}${j.id === guia.id ? ' (guía)' : ''}</span><b>+${vista.ganan[j.id]}</b></li>`)}
      </ul>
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
    <${Contador} etiqueta="Vueltas" ayuda=${`En cada vuelta guía cada uno una vez: ${plural(opciones.vueltas * jugadores.length, 'ronda')}`}
      valor=${opciones.vueltas} min=${1} max=${3} alCambiar=${(vueltas) => cambiar({ vueltas })} prueba="vueltas" />`
}
