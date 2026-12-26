// Para los juegos con sala: la pantalla de quien ya ha hecho lo suyo mientras faltan los demás.
import { Avatar, Boton, clases, Cuerpo, html, Pie } from './componentes.js'

/**
 * Enseña quién ha terminado ya y quién falta. El anfitrión, además, puede seguir sin esperar (`alForzar`).
 * `hechos`: ids de los que ya han acabado. Lo que vaya dentro sale encima de la lista.
 */
export function Espera({ jugadores, hechos, esAnfitrion, alForzar, titulo = 'Esperando a los demás', forzar = 'Seguir sin esperar', children }) {
  const faltan = jugadores.filter((j) => !hechos.includes(j.id)).length
  return html`
    <${Cuerpo} centrado key="espera">
      ${children}
      <h2>${titulo}</h2>
      <p class="suave">${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} de ${jugadores.length}</p>
      <${ListaHechos} jugadores=${jugadores} hechos=${hechos} />
    <//>
    ${esAnfitrion && html`<${Pie}><${Boton} tipo="secundario" alTocar=${alForzar} prueba="forzar">${forzar}<//><//>`}`
}

/** Todos los jugadores: con ✓ los que ya han acabado, y apagados los que faltan. */
export const ListaHechos = ({ jugadores, hechos }) => html`
  <ul class="lista-jugadores" data-prueba="hechos">
    ${jugadores.map((j) => {
      const hecho = hechos.includes(j.id)
      return html`
        <li key=${j.id} class=${clases(hecho && 'activo')} style=${hecho ? undefined : 'opacity: 0.7'} data-hecho=${hecho ? 'si' : 'no'} data-nombre=${j.nombre}>
          <${Avatar} jugador=${j} tamano="s" />
          <span class="lista-nombre">${j.nombre}</span>
          <b aria-label=${hecho ? 'Listo' : 'Falta'}>${hecho ? '✓' : '…'}</b>
        </li>`
    })}
  </ul>`
