import { borrarVelada, leerVelada } from '../nucleo/clasificacion.js'
import { plural } from '../nucleo/texto.js'
import { Aviso, Boton, Confirmar, Cuerpo, html, Marcador, Pantalla, Pie, useAlmacen, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'

/** Copas ganadas en esta reunión. */
export function Velada() {
  const velada = useAlmacen('velada', leerVelada)
  const [seguro, setSeguro] = useState(false)
  const filas = Object.values(velada.copas)
  return html`
    <${Pantalla} titulo="Marcador de la velada" alSalir=${() => ir('/')}>
      <${Cuerpo}>
        ${filas.length === 0
          ? html`<${Aviso} icono="🏆">Aún no habéis terminado ninguna partida. Quien gane un juego se lleva una copa.<//>`
          : html`
            <p class="centro suave">${plural(velada.partidas, 'partida jugada', 'partidas jugadas')}. Una copa por cada victoria.</p>
            <${TablaDeCopas} velada=${velada} />`}
      <//>
      <${Pie}>
        <${Boton} alTocar=${() => ir('/catalogo')} prueba="otro-juego">Elegir juego<//>
        ${filas.length > 0 && html`<${Boton} tipo="suave" alTocar=${() => setSeguro(true)} prueba="poner-a-cero">Poner a cero<//>`}
      <//>
      ${seguro && html`
        <${Confirmar} titulo="¿Poner el marcador a cero?" texto="Se borran las copas de todos." si="Poner a cero" no="Volver"
          alAceptar=${() => { borrarVelada(); setSeguro(false) }} alCerrar=${() => setSeguro(false)} />`}
    <//>`
}

export function TablaDeCopas({ velada }) {
  const filas = Object.values(velada.copas)
  return html`<${Marcador} jugadores=${filas.map((f) => f.jugador)} unidad=${['🏆', '🏆']}
    puntuaciones=${Object.fromEntries(filas.map((f) => [f.jugador.id, f.copas]))} />`
}
