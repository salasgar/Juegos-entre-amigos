import { leerJugadores } from '../nucleo/jugadores.js'
import { cargarJuego, JUEGOS, motivoNo } from '../juegos/registro.js'
import { Avatar, Cuerpo, estiloAcento, Ficha, html, Pantalla, useAlmacen, useEffect, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'

const PEQUES = { si: 'Peques sí', ayuda: 'Peques con ayuda', no: 'Peques no' }

export function Catalogo() {
  const jugadores = useAlmacen('jugadores', leerJugadores)
  return html`
    <${Pantalla} titulo="¿A qué jugamos?" alSalir=${() => ir('/jugadores')}>
      <${Cuerpo}>
        <button type="button" class="catalogo-grupo" onClick=${() => ir('/jugadores')} data-prueba="cambiar-grupo">
          <span>${jugadores.map((j) => html`<${Avatar} key=${j.id} jugador=${j} tamano="s" />`)}</span>
          <b>Cambiar</b>
        </button>
        <${ListaJuegos} n=${jugadores.length} hayPeques=${jugadores.some((j) => j.nivel === 1)} modo="mesa" alElegir=${(id) => ir(`/juego/${id}`)} />
      <//>
    <//>`
}

/** Las tarjetas de los juegos: primero los que se pueden jugar con `n` jugadores en ese modo ('mesa' o 'sala'). */
export function ListaJuegos({ n, modo, hayPeques, alElegir }) {
  const [existe, setExiste] = useState({})
  useEffect(() => {
    let vigente = true
    for (const { id } of JUEGOS) {
      cargarJuego(id).then((modulo) => { if (vigente) setExiste((antes) => ({ ...antes, [id]: Boolean(modulo) })) })
    }
    return () => { vigente = false }
  }, [])

  // En una sala no pintan nada los juegos de un solo móvil.
  const fichas = JUEGOS.filter((juego) => modo !== 'sala' || juego.modos.includes('sala')).map((juego) => ({
    juego,
    motivo: existe[juego.id] === false ? 'Próximamente' : motivoNo(juego, { n, modo }),
    comprobado: existe[juego.id] !== undefined,
  }))
  const ya = fichas.filter((f) => !f.motivo)
  const luego = fichas.filter((f) => f.motivo).sort((a, b) => (a.motivo === 'Próximamente') - (b.motivo === 'Próximamente'))

  const tarjeta = ({ juego, motivo, comprobado }) => html`
    <li key=${juego.id}>
      <button type="button" class="tarjeta-juego" disabled=${Boolean(motivo) || !comprobado} style=${estiloAcento(juego.color)}
        onClick=${() => alElegir(juego.id)} data-prueba=${`juego-${juego.id}`} data-motivo=${motivo}>
        <span class="tarjeta-juego-icono" aria-hidden="true"><i>${juego.icono}</i></span>
        <span class="tarjeta-juego-texto">
          <strong>${juego.nombre}</strong>
          <span>${juego.lema}</span>
          <span class="tarjeta-juego-fichas">
            ${motivo
              ? html`<${Ficha} clase="ficha-motivo">${motivo}<//>`
              : html`
                <${Ficha}>${juego.min === juego.max ? juego.min : `${juego.min}-${juego.max}`} jugadores<//>
                <${Ficha}>${juego.minutos} min<//>
                <${Ficha} icono=${hayPeques && juego.peques === 'si' ? '🧸' : undefined}
                  clase=${hayPeques && juego.peques === 'si' ? 'ficha-peques' : ''}>${PEQUES[juego.peques]}<//>`}
          </span>
        </span>
      </button>
    </li>`

  return html`
    <ul class="catalogo">
      ${luego.length > 0 && ya.length > 0 && html`<li key="ya"><h2 class="catalogo-titulo">Podéis jugar a ${ya.length === 1 ? 'este' : `estos ${ya.length}`}</h2></li>`}
      ${ya.map(tarjeta)}
      ${luego.length > 0 && html`<li key="luego"><h2 class="catalogo-titulo">Ahora no</h2></li>`}
      ${luego.map(tarjeta)}
    </ul>`
}
