import { sonar } from '../../nucleo/sonido.js'
import { separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, Contador, Cronometro, Cuerpo, Ficha, html, Interruptor, ListaJugadores, Pie, Segmentos, TextoGrande, useEffect,
  useLectura,
} from '../../ui/componentes.js'

const NUMEROS = { 2: 'dos', 3: 'tres' }

export function Vista({ vista, jugadores, enviar, reloj }) {
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const quien = jugador(vista.quien)

  useEffect(() => {
    if (vista.fase === 'veredicto') {
      sonar('bocina')
      vibrar([200, 80, 200])
    }
  }, [vista.fase])

  if (vista.fase === 'turno') return html`<${Turno} vista=${vista} quien=${quien} jugador=${jugador} jugadores=${jugadores} enviar=${enviar} />`
  if (vista.fase === 'veredicto') return html`<${Veredicto} vista=${vista} quien=${quien} enviar=${enviar} />`
  return html`<${Reto} vista=${vista} quien=${quien} enviar=${enviar} reloj=${reloj} />`
}

function Turno({ vista, quien, jugador, jugadores, enviar }) {
  const { ultimo, robaA } = vista
  useEffect(() => { if (ultimo) sonar(ultimo.logrado ? 'acierto' : 'fallo') }, [])
  return html`
    <${Cuerpo} centrado key=${`turno-${quien.id}`}>
      <${Ficha}>Ronda ${vista.ronda} de ${vista.rondas}<//>
      ${ultimo && html`
        <p class="cs-ultimo" data-prueba="ultimo">
          ${ultimo.logrado ? '✅ ¡Punto para' : '❌ Sin punto para'} ${jugador(ultimo.id).nombre}${ultimo.logrado ? '!' : ''}
        </p>`}
      <div class="cs-turno entra">
        <span class="suave">${robaA ? 'Rebote: puede robar el punto' : 'Le toca a'}</span>
        <${Avatar} jugador=${quien} tamano="xl" />
        <${TextoGrande}>${quien.nombre}<//>
      </div>
      ${robaA && html`<p>La misma condición que a ${jugador(robaA).nombre}, sin repetir nada de lo que ya se ha dicho.</p>`}
      <${ListaJugadores} jugadores=${jugadores} puntos=${vista.puntos} activo=${quien.id} />
    <//>
    <${Pie}><${Boton} grande alTocar=${() => enviar({ tipo: 'comenzar' })} prueba="comenzar">Comenzar<//><//>`
}

const frase = ({ cosas, texto }) => `Di ${NUMEROS[cosas]} ${separarEmoji(texto).texto}`

function Condicion({ reto }) {
  const { emoji, texto } = separarEmoji(reto.texto)
  return html`
    <div class="cs-condicion" data-prueba="condicion">
      ${emoji && html`<span class="cs-emoji" aria-hidden="true">${emoji}</span>`}
      <p>Di <b>${NUMEROS[reto.cosas]}</b></p>
      <${TextoGrande}>${texto}<//>
    </div>`
}

function Reto({ vista, quien, enviar, reloj }) {
  const { fase, reto, plazo } = vista
  const leyendo = fase === 'lectura'
  useLectura(frase(reto), { activa: leyendo, alAcabar: () => enviar({ tipo: 'leido' }) })
  return html`
    <${Cuerpo} centrado key="reto">
      <${Avatar} jugador=${quien} tamano="m" nombre />
      <${Condicion} reto=${reto} />
      ${leyendo
        ? html`<div class="cs-espera"><span aria-hidden="true">🔊</span><p>El tiempo empieza al acabar de leer</p></div>`
        : html`<${Cronometro} fin=${plazo.fin} total=${plazo.total} reloj=${reloj} />`}
    <//>
    <${Pie}>
      ${leyendo
        ? html`<${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'leido' })} prueba="ya-leido">Ya está leído<//>`
        : html`<${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'parar' })} prueba="parar">¡Ya las ha dicho!<//>`}
    <//>`
}

function Veredicto({ vista, quien, enviar }) {
  const decidir = (logrado) => () => enviar({ tipo: 'veredicto', logrado })
  return html`
    <${Cuerpo} centrado key="veredicto">
      <${Avatar} jugador=${quien} tamano="l" />
      <${TextoGrande}>¿Lo ha conseguido ${quien.nombre}?<//>
      <${Condicion} reto=${vista.reto} />
      ${vista.enVozAlta && html`<${BotonVoz} texto=${frase(vista.reto)} />`}
    <//>
    <${Pie} fila>
      <${Boton} grande tipo="no" icono="✘" alTocar=${decidir(false)} prueba="no">No<//>
      <${Boton} grande tipo="si" icono="✔" alTocar=${decidir(true)} prueba="si">Sí<//>
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  const fijo = opciones.tiempo !== 'edad'
  return html`
    <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${1} max=${10} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />
    <${Segmentos} etiqueta="Tiempo" valor=${fijo ? 'fijo' : 'edad'} prueba="tiempo"
      ayuda=${fijo ? 'El mismo para todos' : 'Peques, 10 segundos; niños, 7; jóvenes y adultos, 5'}
      opciones=${[{ valor: 'edad', texto: 'Según la edad' }, { valor: 'fijo', texto: 'Fijo' }]}
      alCambiar=${(v) => cambiar({ tiempo: v === 'fijo' ? 5 : 'edad' })} />
    ${fijo && html`
      <${Contador} etiqueta="Segundos" valor=${opciones.tiempo} min=${3} max=${15} alCambiar=${(tiempo) => cambiar({ tiempo })} prueba="segundos" />`}
    <${Interruptor} etiqueta="Rebote" ayuda="Si falla, el siguiente puede robar el punto" valor=${opciones.rebote}
      alCambiar=${(rebote) => cambiar({ rebote })} prueba="rebote" />`
}
