import { sonar } from '../../nucleo/sonido.js'
import { plural, separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, Contador, Cronometro, Cuerpo, Ficha, html, Marcador, Pie, Segmentos, SelectorJugador, TextoGrande, useEffect,
  useLectura,
} from '../../ui/componentes.js'
import { puntosDe } from './motor.js'

export function Vista(props) {
  const Fase = { listos: Listos, buscando: Buscando, recuento: Recuento }[props.vista.fase]
  return Fase && html`<${Fase} key=${`${props.vista.fase}-${props.vista.ronda}`} ...${props} />`
}

const enVoz = (cosa) => `¡A buscar! ${separarEmoji(cosa).texto}`

function Listos({ vista, jugadores, enviar }) {
  return html`
    <${Cuerpo} centrado key="listos">
      <${Ficha}>Ronda ${vista.ronda} de ${vista.total}<//>
      <span class="bs-meta" aria-hidden="true">🏁</span>
      <${TextoGrande}>Todos junto a la meta<//>
      <p class="suave">Deprisa, pero andando.</p>
      <div class="bs-corro">${jugadores.map((j) => html`<${Avatar} key=${j.id} jugador=${j} tamano="m" />`)}</div>
    <//>
    <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'ya' })} prueba="ya">¡Ya!<//><//>`
}

function Cosa({ cosa }) {
  const { emoji, texto } = separarEmoji(cosa)
  return html`
    <div class="bs-cosa" data-prueba="cosa">
      ${emoji && html`<span class="bs-emoji" aria-hidden="true">${emoji}</span>`}
      <${TextoGrande}>${texto}<//>
    </div>`
}

function Buscando({ vista, jugadores, enviar, reloj }) {
  const { llegadas, plazo, cosa } = vista
  useEffect(() => {
    sonar('bocina')
    vibrar(200)
  }, [cosa])
  useLectura(enVoz(cosa))
  const todos = llegadas.length === jugadores.length
  // El puesto va en el nombre, para que se vea quién ha llegado antes.
  const conPuesto = jugadores.map((j) => (llegadas.includes(j.id) ? { ...j, nombre: `${llegadas.indexOf(j.id) + 1}.º ${j.nombre}` } : j))
  return html`
    <${Cuerpo} key="buscando">
      <div class="bs-arriba">
        <${BotonVoz} texto=${enVoz(cosa)} />
        <${Cronometro} fin=${plazo.fin} total=${plazo.total} reloj=${reloj} tamano="m" />
        ${llegadas.length === 0
          ? html`<button type="button" class="boton-redondo" aria-label="Pedir otra cosa" onClick=${() => enviar({ tipo: 'otra' })} data-prueba="otra">↻</button>`
          : html`<span class="hueco-redondo" />`}
      </div>
      <${Cosa} cosa=${cosa} />
      <p class="centro suave">Al llegar con ello, toca tu dibujo.</p>
      <${SelectorJugador} jugadores=${conPuesto} elegido=${llegadas} alElegir=${(id) => enviar({ tipo: 'llega', id })} />
    <//>
    <${Pie}>
      <${Boton} tipo=${todos ? 'principal' : 'secundario'} alTocar=${() => enviar({ tipo: 'parar' })} prueba="parar">${todos ? '¡Ya estamos todos!' : 'Terminar la ronda'}<//>
    <//>`
}

function Recuento({ vista, jugadores, enviar }) {
  const { llegadas, cosa } = vista
  useEffect(() => { sonar(llegadas.length ? 'fanfarria' : 'fallo') }, [])
  const primero = jugadores.find((j) => j.id === llegadas[0])
  return html`
    <${Cuerpo} key="recuento">
      <div class="centro pila">
        <p class="suave">${separarEmoji(cosa).texto}</p>
        ${primero
          ? html`<div><${Avatar} jugador=${primero} tamano="l" /></div><${TextoGrande}>¡Primer puesto para ${primero.nombre}!<//>`
          : html`<${TextoGrande}>¡Se acabó! Esta vez no ha llegado nadie<//>`}
        ${llegadas.length > 0 && html`
          <ul class="lista-jugadores" data-prueba="llegadas">
            ${llegadas.map((id, i) => {
              const j = jugadores.find((x) => x.id === id)
              return html`<li key=${id}><${Avatar} jugador=${j} tamano="s" /><span class="lista-nombre">${j.nombre}</span><b>+${puntosDe(i)}</b></li>`
            })}
          </ul>`}
      </div>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} />
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">${vista.ronda >= vista.total ? 'Ver la clasificación' : 'Siguiente ronda'}<//>
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Segmentos} etiqueta="Dónde estáis" valor=${opciones.sitio} prueba="sitio"
      opciones=${[{ valor: 'casa', texto: '🏠 En casa' }, { valor: 'parque', texto: '🌳 En el parque' }]} alCambiar=${(sitio) => cambiar({ sitio })} />
    <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${1} max=${15} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />
    <${Contador} etiqueta="Tiempo para buscar" ayuda=${plural(opciones.segundos, 'segundo')} valor=${opciones.segundos} min=${30} max=${180} paso=${15}
      alCambiar=${(segundos) => cambiar({ segundos })} prueba="segundos" />`
}
