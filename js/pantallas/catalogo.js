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
        <${ListaJuegos} n=${jugadores.length} modo="mesa" alElegir=${(id) => ir(`/juego/${id}`)} />
      <//>
    <//>`
}

/** Las tarjetas de los juegos: primero los que se pueden jugar con `n` jugadores en ese modo ('mesa' o 'sala'). */
export function ListaJuegos({ n, modo, alElegir }) {
  const [existe, setExiste] = useState({})
  useEffect(() => {
    let vigente = true
    for (const { id } of JUEGOS) {
      cargarJuego(id).then((modulo) => { if (vigente) setExiste((antes) => ({ ...antes, [id]: Boolean(modulo) })) })
    }
    return () => { vigente = false }
  }, [])

  const fichas = JUEGOS.map((juego) => ({
    juego,
    motivo: existe[juego.id] === false ? 'Próximamente' : motivoNo(juego, { n, modo }),
    comprobado: existe[juego.id] !== undefined,
  }))
  const orden = [...fichas.filter((f) => !f.motivo), ...fichas.filter((f) => f.motivo && f.motivo !== 'Próximamente'),
    ...fichas.filter((f) => f.motivo === 'Próximamente')]

  return html`
    <ul class="catalogo">
      ${orden.map(({ juego, motivo, comprobado }) => html`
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
                    <${Ficha}>${juego.min}-${juego.max} jugadores<//>
                    <${Ficha}>${juego.minutos} min<//>
                    <${Ficha}>${PEQUES[juego.peques]}<//>`}
              </span>
            </span>
          </button>
        </li>`)}
    </ul>`
}
