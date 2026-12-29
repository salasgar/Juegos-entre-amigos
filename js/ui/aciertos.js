// En mesa, cuando todos contestan a la vez de palabra o con los dedos: apuntar quiénes han acertado.
import { Boton, Cuerpo, html, Pie, SelectorJugador, useState } from './componentes.js'

/** Lo que vaya dentro sale encima. `jugadores`: los que podían acertar. `alAceptar` recibe la lista de ids (puede ir vacía). */
export function QuienAcierta({ jugadores, alAceptar, children }) {
  const [elegidos, setElegidos] = useState([])
  const alternar = (id) => setElegidos((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))
  return html`
    <${Cuerpo} key="aciertos">
      ${children}
      <h2 class="centro">¿Quién ha acertado?</h2>
      <${SelectorJugador} jugadores=${jugadores} elegido=${elegidos} alElegir=${alternar} />
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => alAceptar(elegidos)} prueba="aciertan">
        ${elegidos.length === 0 ? 'Nadie' : elegidos.length === 1 ? 'Solo 1' : `Han sido ${elegidos.length}`}
      <//>
    <//>`
}
