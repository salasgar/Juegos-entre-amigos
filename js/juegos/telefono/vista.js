import { sonar } from '../../nucleo/sonido.js'
import { separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Aviso, Avatar, Boton, BotonVoz, CampoTexto, clases, Confeti, Contador, Cronometro, Cuerpo, Ficha, html, Interruptor, Marcador,
  Pie, useEffect, useLectura, useRef, useRestante, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { Dibujo, Lienzo } from './lienzo.js'
import { MAX_FRASE, MAX_TEXTO } from './motor.js'

export function Vista(props) {
  const { vista, yo } = props
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  const Fase = { frase: MiFrase, paso: Paso, final: Final, voto: Voto, corazones: Corazones }[vista.fase]
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.ronda}-${vista.paso}-${vista.cadena}-${yo?.id}`} ...${props} jugador=${jugador} />`
}

// ── Lo que se está haciendo ──

const CLAVE_BORRADOR = 'ja.telefono.borrador'

/** Un texto o un dibujo a medias, que aguanta que se recargue la página. */
function useBorrador(clave, inicial) {
  const [valor, poner] = useState(() => {
    try {
      const guardado = JSON.parse(sessionStorage.getItem(CLAVE_BORRADOR))
      if (guardado?.clave === clave) return guardado.valor
    } catch { /* sin almacén o roto: se empieza en blanco */ }
    return inicial
  })
  const actual = useRef(valor)
  actual.current = valor
  const cambiar = (nuevo) => {
    actual.current = nuevo
    poner(nuevo)
    try {
      sessionStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ clave, valor: nuevo }))
    } catch { /* da igual */ }
  }
  return [valor, cambiar, actual]
}

/** Al acabarse el tiempo se manda lo que haya, aunque esté a medias. El motor da un margen para que llegue. */
function useAlAcabarse(fin, reloj, hacer) {
  const restante = useRestante(fin, reloj)
  const acabado = fin != null && restante === 0
  useEffect(() => { if (acabado) hacer() }, [acabado])
}

const Reloj = ({ vista, reloj }) => vista.fin != null && html`
  <${Cronometro} fin=${vista.fin} total=${vista.total} reloj=${reloj} tamano="s" />`

/** La frase o la descripción que hay que dibujar, en grande; para quien no lee, se oye sola. */
function Encargo({ texto, titulo, peque }) {
  const { emoji, texto: limpio } = separarEmoji(texto)
  useLectura(limpio, { activa: peque })
  return html`
    <div class="tl-encargo">
      <span class="suave">${titulo}</span>
      <p>${emoji && html`<span class="tl-emoji" aria-hidden="true">${emoji}</span>`}<strong data-prueba="encargo">${limpio}</strong></p>
      <${BotonVoz} texto=${limpio} />
    </div>`
}

function MiFrase({ vista, yo, jugadores, enviar, esAnfitrion, reloj }) {
  const [texto, cambiar, actual] = useBorrador(`frase-${yo.id}`, '')
  const hecho = vista.listos.includes(yo.id)
  const mandar = () => enviar({ tipo: 'listo', texto: actual.current })
  useAlAcabarse(hecho ? null : vista.fin, reloj, mandar)
  if (hecho) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.listos} titulo="Faltan frases por escribir" esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })} />`
  }
  return html`
    <${Cuerpo} key="frase">
      <div class="tl-barra"><h2>Escribe una frase</h2><${Reloj} vista=${vista} reloj=${reloj} /></div>
      <p class="suave">Primero la dibujas tú y los demás intentan adivinarla. ¡Que tenga gracia!</p>
      <${CampoTexto} etiqueta="Tu frase" valor=${texto} alCambiar=${cambiar} alAceptar=${mandar} maximo=${MAX_FRASE} prueba="frase" />
      ${yo.nivel === 1 && html`<${Aviso}>Pide a alguien que no esté jugando que escriba lo que tú le digas.<//>`}
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${mandar} prueba="listo">${texto.trim() ? 'Listo' : 'Una al azar'}<//>
    <//>`
}

function Paso(props) {
  const { vista, yo, jugadores, enviar, modo, esAnfitrion } = props
  if (modo === 'sala' && vista.hecho) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion}
        titulo=${vista.tipo === 'dibujo' ? 'Aún hay quien dibuja' : 'Aún hay quien escribe'} alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Ficha}>Paso ${vista.paso + 1} de ${vista.pasos}<//>
      <//>`
  }
  if (!vista.consigna) return null
  return vista.tipo === 'dibujo' ? html`<${Dibujar} ...${props} />` : html`<${Escribir} ...${props} />`
}

const Barra = ({ vista, reloj, titulo }) => html`
  <div class="tl-barra">
    <${Ficha}>${titulo}Paso ${vista.paso + 1} de ${vista.pasos}<//>
    <${Reloj} vista=${vista} reloj=${reloj} />
  </div>`

const claveDe = ({ ronda, paso, consigna }, id) => `${id}-${ronda}-${paso}-${JSON.stringify(consigna).slice(0, 60)}`

function Dibujar({ vista, yo, enviar, reloj, modo }) {
  const [trazos, cambiar, actual] = useBorrador(claveDe(vista, yo.id), [])
  const mandar = () => enviar({ tipo: 'listo', paso: vista.paso, trazos: actual.current })
  useAlAcabarse(vista.fin, reloj, mandar)
  return html`
    <${Cuerpo} clase="tl-dibujar" key="dibujar">
      <${Barra} vista=${vista} reloj=${reloj} titulo=${modo === 'mesa' ? `${yo.nombre} · ` : ''} />
      <${Encargo} texto=${vista.consigna.texto} titulo="Dibuja:" peque=${yo.nivel === 1} />
      <${Lienzo} trazos=${trazos} alCambiar=${cambiar} />
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!trazos.length} alTocar=${mandar} prueba="listo">${trazos.length ? 'Listo' : 'Dibuja algo'}<//>
    <//>`
}

function Escribir({ vista, yo, enviar, reloj, modo }) {
  const [texto, cambiar, actual] = useBorrador(claveDe(vista, yo.id), '')
  const mandar = () => enviar({ tipo: 'listo', paso: vista.paso, texto: actual.current })
  useAlAcabarse(vista.fin, reloj, mandar)
  const peque = yo.nivel === 1
  useLectura('Pide a alguien que no esté jugando que escriba lo que tú le digas', { activa: peque })
  return html`
    <${Cuerpo} key="escribir">
      <${Barra} vista=${vista} reloj=${reloj} titulo=${modo === 'mesa' ? `${yo.nombre} · ` : ''} />
      <h2 class="centro">¿Qué es este dibujo?</h2>
      ${peque && html`<${Aviso}>Pide a alguien que no esté jugando que escriba lo que tú le digas.<//>`}
      <${Dibujo} trazos=${vista.consigna.trazos} clase="tl-mirar" />
      <${CampoTexto} valor=${texto} alCambiar=${cambiar} alAceptar=${() => texto.trim() && mandar()} marcador="Creo que es…"
        maximo=${MAX_TEXTO} prueba="descripcion" />
    <//>
    <${Pie}>
      <${Boton} grande tipo=${texto.trim() ? 'principal' : 'secundario'} alTocar=${mandar} prueba="listo">${texto.trim() ? 'Listo' : 'No sé qué es'}<//>
    <//>`
}

// ── El final ──

const Titulo = ({ vista, modo }) => html`
  <div class="tl-barra">
    <h2>${modo === 'mesa' ? 'La cadena' : `Cadena ${vista.cadena} de ${vista.cadenas}`}</h2>
    ${vista.rondas > 1 && html`<${Ficha}>Ronda ${vista.ronda} de ${vista.rondas}<//>`}
  </div>`

const Autor = ({ autor }) => (autor
  ? html`<span class="tl-autor"><${Avatar} jugador=${autor} tamano="s" /><b>${autor.nombre}</b></span>`
  : html`<span class="tl-autor suave">La frase del principio</span>`)

/** Un eslabón de la cadena. Lo que vaya dentro sale debajo (los botones de votar, los corazones). */
function Eslabon({ item, jugador, children, clase }) {
  return html`
    <li class=${clases('tl-eslabon', clase)} data-tipo=${item.tipo}>
      <${Autor} autor=${item.autor && jugador(item.autor)} />
      ${item.tipo === 'dibujo'
        ? html`<${Dibujo} trazos=${item.trazos} />`
        : html`<p class="tl-bocadillo">${separarEmoji(item.texto).emoji && html`<span aria-hidden="true">${separarEmoji(item.texto).emoji} </span>`}
            <span>${separarEmoji(item.texto).texto}</span><${BotonVoz} texto=${separarEmoji(item.texto).texto} prueba="oir-eslabon" /></p>`}
      ${children}
    </li>`
}

function Final({ vista, jugador, enviar, modo, esAnfitrion }) {
  const ultimo = useRef()
  useEffect(() => {
    sonar('toque')
    ultimo.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [vista.items.length])
  return html`
    <${Cuerpo} key="final">
      <${Titulo} vista=${vista} modo=${modo} />
      <ul class="tl-cadena" data-prueba="cadena">
        ${vista.items.map((item, i) => html`<${Eslabon} key=${i} item=${item} jugador=${jugador} clase="entra" />`)}
      </ul>
      <div ref=${ultimo} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'siguiente', cadena: vista.cadena, vistos: vista.items.length })} prueba="siguiente">${vista.quedan ? 'Siguiente' : 'A votar ❤️'}<//>`
        : html`<p class="centro suave">Quien dirige la partida va enseñando la cadena.</p>`}
    <//>`
}

function Voto({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  const [elegido, setElegido] = useState(vista.miVoto)
  const enSala = modo === 'sala'
  const votado = enSala && vista.miVoto != null && elegido === vista.miVoto
  return html`
    <${Cuerpo} key="voto">
      <${Titulo} vista=${vista} modo=${modo} />
      <p class="centro">${enSala ? 'Dale un ❤️ al paso que más te ha gustado.' : 'Entre todos: ¿cuál es el mejor paso? Tocadlo.'}</p>
      <ul class="tl-cadena">
        ${vista.items.map((item, i) => {
          const mio = enSala && item.autor === yo.id
          return html`
            <${Eslabon} key=${i} item=${item} jugador=${jugador} clase=${elegido === i && i > 0 ? 'tl-elegido' : ''}>
              ${i > 0 && (mio
                ? html`<small class="suave">Es tuyo</small>`
                : html`<button type="button" class="tl-corazon" aria-pressed=${elegido === i ? 'true' : 'false'}
                    data-prueba=${`corazon-${i}`} onClick=${() => { sonar('toque'); setElegido(i) }}>${elegido === i ? '❤️' : '🤍'} Este</button>`)}
            <//>`
        })}
      </ul>
      ${enSala && html`<p class="centro suave" data-prueba="votos">Han votado ${vista.hanVotado.length} de ${jugadores.length}</p>`}
    <//>
    <${Pie}>
      ${votado
        ? html`<p class="centro tl-votado" data-prueba="votado">Ya has votado ✓ <small>Puedes cambiarlo hasta que voten todos</small></p>`
        : html`<${Boton} grande desactivado=${elegido == null} alTocar=${() => enviar({ tipo: 'votar', item: elegido })} prueba="votar">
            ${elegido == null ? 'Elige un paso' : 'Dar el ❤️'}<//>`}
      ${enSala && esAnfitrion && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación ya<//>`}
    <//>`
}

function Corazones({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  useEffect(() => {
    if (!vista.intacta) return
    sonar('fanfarria')
    vibrar([100, 60, 100])
  }, [])
  const votados = Object.entries(vista.corazones)
  return html`
    <${Cuerpo} key="corazones">
      <${Titulo} vista=${vista} modo=${modo} />
      ${vista.intacta && html`<${Confeti} /><p class="tl-intacta" data-prueba="intacta">🎉 ¡Ha llegado intacta!<small>Un punto para todos los de esta cadena</small></p>`}
      ${votados.length
        ? html`<ul class="tl-cadena" data-prueba="corazones">
            ${votados.sort((a, b) => b[1] - a[1]).map(([i, n]) => html`
              <${Eslabon} key=${i} item=${vista.items[i]} jugador=${jugador}>
                <b class="tl-cuantos">${'❤️'.repeat(Math.min(n, 10))}</b>
              <//>`)}
          </ul>`
        : html`<p class="centro suave">Esta vez no ha habido corazones.</p>`}
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'siguiente', cadena: vista.cadena })} prueba="seguir">
            ${vista.ultima ? 'Ver la clasificación' : modo === 'mesa' ? 'Siguiente ronda' : 'Siguiente cadena'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a lo siguiente.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar, modo }) {
  return modo === 'sala'
    ? html`<${Interruptor} etiqueta="Frases propias" ayuda="Cada uno escribe la frase que va a dibujar" valor=${opciones.frasesPropias}
        alCambiar=${(frasesPropias) => cambiar({ frasesPropias })} prueba="propias" />`
    : html`<${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${1} max=${4} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`
}
