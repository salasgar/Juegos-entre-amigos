import { sonar } from '../../nucleo/sonido.js'
import {
  Avatar, Boton, clases, Confeti, Cuerpo, html, ListaJugadores, Pie, Segmentos, useEffect, useRef,
} from '../../ui/componentes.js'

export function Vista({ vista, jugadores, enviar }) {
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const quien = jugador(vista.quien)
  const hechas = vista.cajas.filter(Boolean).length
  const antes = useRef(hechas)
  const final = vista.fase === 'final'
  useEffect(() => {
    if (hechas > antes.current) sonar(final ? 'fanfarria' : 'acierto')
    antes.current = hechas
  }, [hechas])

  return html`
    <${Cuerpo} key="tablero">
      ${final && html`<${Confeti} />`}
      <div class="cj-turno" data-prueba="turno">
        ${final
          ? html`<strong>¡Tablero completo!</strong>`
          : html`<${Avatar} jugador=${quien} tamano="s" /><strong>Le toca a ${quien.nombre}</strong>`}
      </div>
      <${Tablero} vista=${vista} jugador=${jugador} enviar=${enviar} />
      <${ListaJugadores} jugadores=${jugadores} puntos=${vista.puntos} activo=${final ? null : vista.quien} />
    <//>
    ${final && html`
      <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">Ver la clasificación<//><//>`}`
}

/** Una rejilla en la que se alternan pistas finas (puntos y rayas) y anchas (cajas). */
function Tablero({ vista, jugador, enviar }) {
  const { columnas, filas, rayas, cajas, ultima, fase } = vista
  const piezas = []
  for (let f = 0; f <= filas * 2; f++) {
    for (let c = 0; c <= columnas * 2; c++) {
      const [fi, ci] = [f >> 1, c >> 1]
      if (f % 2 === 0 && c % 2 === 0) piezas.push(html`<i key=${`p${f}-${c}`} class="cj-punto" aria-hidden="true" />`)
      else if (f % 2 === 1 && c % 2 === 1) {
        const de = cajas[fi * columnas + ci] && jugador(cajas[fi * columnas + ci])
        piezas.push(html`
          <span key=${`c${f}-${c}`} class=${clases('cj-caja', de && 'cj-cerrada')} style=${de ? { background: de.color } : undefined}
            data-caja=${de ? de.nombre : ''}>${de ? de.emoji : ''}</span>`)
      } else {
        const raya = f % 2 === 0 ? `h${fi * columnas + ci}` : `v${fi * (columnas + 1) + ci}`
        const de = rayas[raya] && jugador(rayas[raya])
        piezas.push(html`
          <button type="button" key=${raya} disabled=${Boolean(de) || fase !== 'turno'} data-prueba=${`raya-${raya}`}
            class=${clases('cj-raya', raya[0] === 'h' ? 'cj-h' : 'cj-v', de && 'cj-puesta', raya === ultima && 'cj-ultima')}
            style=${de ? { '--color': de.color } : undefined}
            aria-label=${`Raya ${raya[0] === 'h' ? 'horizontal' : 'vertical'}, fila ${fi + 1}, columna ${ci + 1}${de ? `, de ${de.nombre}` : ''}`}
            onClick=${() => { sonar('toque'); enviar({ tipo: 'raya', raya }) }} />`)
      }
    }
  }
  return html`
    <div class="cj-tablero" style=${{
      gridTemplateColumns: `repeat(${columnas}, var(--fina) minmax(0, 1fr)) var(--fina)`,
      gridTemplateRows: `repeat(${filas}, var(--fina) minmax(0, 1fr)) var(--fina)`,
    }}>${piezas}</div>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Segmentos} etiqueta="Tablero" valor=${opciones.tablero} prueba="tablero"
      opciones=${[{ valor: 'pequeno', texto: '3 × 3' }, { valor: 'mediano', texto: '4 × 4' }, { valor: 'grande', texto: '5 × 5' }]}
      alCambiar=${(tablero) => cambiar({ tablero })} />`
}
