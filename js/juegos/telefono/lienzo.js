// El lienzo para dibujar con el dedo y el componente que pinta un dibujo a cualquier tamaño.
import { Boton, clases, html, useRef, useState } from '../../ui/componentes.js'
import { anadirPunto, cabe, COLORES, GROSORES, LADO } from './trazos.js'

const NOMBRES_COLOR = ['Negro', 'Rojo', 'Naranja', 'Amarillo', 'Verde', 'Azul', 'Morado', 'Marrón']

const trazoSvg = ({ c, g, p }, i) => p.length === 2
  ? html`<circle key=${i} cx=${p[0]} cy=${p[1]} r=${GROSORES[g] / 2} fill=${COLORES[c]} />`
  : html`<polyline key=${i} points=${p.join(' ')} fill="none" stroke=${COLORES[c]} stroke-width=${GROSORES[g]}
      stroke-linecap="round" stroke-linejoin="round" />`

/** Un dibujo (lista de trazos), a todo el ancho que le den. El papel es siempre blanco. */
export const Dibujo = ({ trazos, clase }) => html`
  <svg class=${clases('tl-papel', clase)} viewBox=${`0 0 ${LADO} ${LADO}`} role="img" aria-label="Dibujo" data-trazos=${trazos.length}>
    ${trazos.map(trazoSvg)}
    ${!trazos.length && html`<text x="500" y="520" text-anchor="middle" class="tl-blanco">(en blanco)</text>`}
  </svg>`

/** Lienzo táctil. `trazos` es el dibujo y `alCambiar(trazos)` lo cambia; guarda él la historia para deshacer. */
export function Lienzo({ trazos, alCambiar }) {
  const [color, setColor] = useState(0)
  const [grosor, setGrosor] = useState(0)
  const [enCurso, setEnCurso] = useState(null)
  const [lleno, setLleno] = useState(false)
  const actual = useRef(null) // el trazo que se está haciendo, sin esperar al repintado
  const historia = useRef([])

  const punto = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * LADO, ((e.clientY - r.top) / r.height) * LADO]
  }

  function empezar(e) {
    if (actual.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const trazo = { c: color, g: grosor, p: anadirPunto([], ...punto(e)) }
    if (!cabe(trazos, trazo)) return setLleno(true)
    actual.current = { id: e.pointerId, trazo }
    setEnCurso(trazo)
  }

  function seguir(e) {
    const hecho = actual.current
    if (!hecho || hecho.id !== e.pointerId) return
    const p = anadirPunto(hecho.trazo.p, ...punto(e))
    if (p === hecho.trazo.p) return
    const trazo = { ...hecho.trazo, p }
    if (!cabe(trazos, trazo)) return setLleno(true)
    hecho.trazo = trazo
    setEnCurso(trazo)
  }

  function acabar(e) {
    const hecho = actual.current
    if (!hecho || hecho.id !== e.pointerId) return
    actual.current = null
    setEnCurso(null)
    cambiar([...trazos, hecho.trazo])
  }

  function cambiar(nuevos) {
    historia.current.push(trazos)
    alCambiar(nuevos)
  }

  function deshacer() {
    setLleno(false)
    alCambiar(historia.current.pop() ?? trazos.slice(0, -1))
  }

  const todos = enCurso ? [...trazos, enCurso] : trazos
  return html`
    <div class="tl-taller">
      <svg class="tl-papel tl-lienzo" viewBox=${`0 0 ${LADO} ${LADO}`} data-prueba="lienzo" data-trazos=${trazos.length}
        role="img" aria-label="Lienzo para dibujar" onPointerDown=${empezar} onPointerMove=${seguir}
        onPointerUp=${acabar} onPointerCancel=${acabar} onLostPointerCapture=${acabar} onContextMenu=${(e) => e.preventDefault()}>
        ${todos.map(trazoSvg)}
      </svg>
      ${lleno && html`<p class="tl-lleno" role="status">Dibujo lleno: ya no cabe más.</p>`}
      <div class="tl-colores" role="radiogroup" aria-label="Color">
        ${COLORES.map((c, i) => html`
          <button type="button" role="radio" key=${c} aria-checked=${i === color ? 'true' : 'false'} aria-label=${NOMBRES_COLOR[i]}
            style=${{ '--color': c }} onClick=${() => setColor(i)} data-prueba=${`color-${i}`} />`)}
      </div>
      <div class="tl-herramientas">
        ${GROSORES.map((g, i) => html`
          <button type="button" key=${g} class="tl-grosor" aria-pressed=${i === grosor ? 'true' : 'false'}
            aria-label=${i ? 'Trazo grueso' : 'Trazo fino'} onClick=${() => setGrosor(i)} data-prueba=${`grosor-${i}`}>
            <i style=${{ width: `${i ? 20 : 7}px`, height: `${i ? 20 : 7}px` }} />
          </button>`)}
        <${Boton} tipo="secundario" repetible alTocar=${deshacer} desactivado=${!trazos.length && !historia.current.length} prueba="deshacer" etiqueta="Deshacer">↩<//>
        <${Boton} tipo="secundario" alTocar=${() => { setLleno(false); cambiar([]) }} desactivado=${!trazos.length} prueba="borrar" etiqueta="Borrar todo">🗑<//>
      </div>
    </div>`
}
