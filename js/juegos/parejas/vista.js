import { sonar } from '../../nucleo/sonido.js'
import { plural } from '../../nucleo/texto.js'
import {
  Avatar, Boton, clases, Confeti, Contador, Cuerpo, html, ListaJugadores, Pie, Segmentos, useEffect, useRef,
} from '../../ui/componentes.js'
import { TAMANOS } from './motor.js'

export function Vista({ vista, jugadores, enviar }) {
  const quien = jugadores.find((j) => j.id === vista.quien)
  const solo = jugadores.length === 1
  const hechas = Object.values(vista.puntos).reduce((a, b) => a + b, 0)
  const antes = useRef(hechas)
  const final = vista.fase === 'final'

  useEffect(() => { if (vista.fase === 'ver') sonar('fallo') }, [vista.fase])
  useEffect(() => {
    if (hechas > antes.current) sonar(final ? 'fanfarria' : 'acierto')
    antes.current = hechas
  }, [hechas])

  const columnas = vista.cartas.length <= 16 ? 4 : 5
  return html`
    <${Cuerpo} key="tablero">
      ${final && html`<${Confeti} />`}
      <div class="pj-turno" data-prueba="turno">
        ${solo
          ? html`<strong>${plural(vista.intentos, 'intento')}</strong>`
          : final
            ? html`<strong>¡No quedan cartas!</strong>`
            : html`<${Avatar} jugador=${quien} tamano="s" /><strong>${vista.fase === 'ver' ? '¡Casi! No son iguales' : `Le toca a ${quien.nombre}`}</strong>`}
      </div>
      <div class="pj-tablero" style=${{ '--columnas': columnas }}>
        ${vista.cartas.map((c, i) => {
          const duena = c.de && jugadores.find((j) => j.id === c.de)
          return html`
            <button type="button" key=${i} disabled=${Boolean(c.dibujo) || vista.fase !== 'turno'} data-prueba=${`carta-${i}`}
              class=${clases('pj-carta', c.dibujo && 'pj-abierta', duena && 'pj-ganada')} style=${duena ? { '--color': duena.color } : undefined}
              aria-label=${c.dibujo ? `Carta ${i + 1}: ${c.dibujo}` : `Carta ${i + 1}, tapada`}
              onClick=${() => { sonar('toque'); enviar({ tipo: 'levantar', i }) }}>${c.dibujo ?? ''}</button>`
        })}
      </div>
      ${!solo && html`<${ListaJugadores} jugadores=${jugadores} puntos=${vista.puntos} activo=${final ? null : vista.quien} />`}
    <//>
    ${final && html`
      <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">Ver la clasificación<//><//>`}`
}

export function Opciones({ opciones, cambiar }) {
  const i = Math.max(0, TAMANOS.indexOf(opciones.parejas))
  return html`
    <${Contador} etiqueta="Parejas" valor=${i} min=${0} max=${TAMANOS.length - 1} formato=${(n) => String(TAMANOS[n])}
      alCambiar=${(n) => cambiar({ parejas: TAMANOS[n] })} prueba="parejas" />
    <${Segmentos} etiqueta="Dibujos" valor=${opciones.tema} prueba="tema" ayuda=${opciones.tema === 'dificil' ? 'Relojes y caras que se parecen mucho' : ''}
      opciones=${[{ valor: 'animales', texto: 'Animales' }, { valor: 'comida', texto: 'Comida' }, { valor: 'mezcla', texto: 'Mezcla' }, { valor: 'dificil', texto: 'Difícil' }]}
      alCambiar=${(tema) => cambiar({ tema })} />`
}
