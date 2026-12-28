import { sonar } from '../../nucleo/sonido.js'
import { separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, Contador, Cuerpo, Ficha, html, Interruptor, Pie, Segmentos, Tarjeta, TextoGrande, useEffect, useLectura,
} from '../../ui/componentes.js'

export function Vista({ vista, jugadores, enviar }) {
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const quien = jugador(vista.quien)
  const reto = vista.reto && separarEmoji(vista.reto)

  useEffect(() => {
    if (vista.fase !== 'explosion') return
    sonar('explosion')
    vibrar([400, 100, 600])
  }, [vista.fase])

  // El tic-tac: la vista no sabe cuánto queda, solo si va deprisa.
  useEffect(() => {
    if (vista.fase !== 'turno') return
    const cada = setInterval(() => sonar('tic'), vista.rapido ? 280 : 1000)
    return () => clearInterval(cada)
  }, [vista.fase, vista.rapido])

  useLectura(reto?.texto, { activa: vista.fase === 'lectura', alAcabar: () => enviar({ tipo: 'leido' }) })

  if (vista.fase === 'listos') return html`<${Listos} vista=${vista} quien=${quien} jugador=${jugador} enviar=${enviar} />`
  if (vista.fase === 'explosion') return html`<${Explosion} vista=${vista} quien=${quien} jugadores=${jugadores} enviar=${enviar} />`
  return html`<${Turno} vista=${vista} quien=${quien} despues=${jugador(vista.despues)} reto=${reto} enviar=${enviar} />`
}

const Rondas = ({ vista }) => html`<${Ficha}>Ronda ${vista.ronda}${vista.rondas ? ` de ${vista.rondas}` : ''}<//>`

const vidas = (n) => (n > 0 ? '❤️'.repeat(n) : '💀')

function Listos({ vista, quien, jugador, enviar }) {
  return html`
    <${Cuerpo} centrado key=${`listos-${vista.ronda}-${vista.repetida}`}>
      <${Rondas} vista=${vista} />
      ${vista.repetida && html`<p class="suave">Se repite la ronda, sin contar la anterior.</p>`}
      <div class="pt-quien entra">
        <span class="suave">Empieza</span>
        <${Avatar} jugador=${quien} tamano="xl" />
        <${TextoGrande}>${quien.nombre}<//>
        ${vista.vidas && html`<span class="pt-vidas" data-prueba="vidas">${vidas(vista.vidas[quien.id])}</span>`}
      </div>
      <p>Después, ${jugador(vista.despues).nombre}. Dadle el móvil a ${quien.nombre}.</p>
    <//>
    <${Pie}>
      <${Boton} grande icono="🔥" alTocar=${() => enviar({ tipo: 'encender' })} prueba="encender">Encender la mecha<//>
    <//>`
}

function Turno({ vista, quien, despues, reto, enviar }) {
  const leyendo = vista.fase === 'lectura'
  return html`
    <${Cuerpo} centrado key=${`turno-${quien.id}`}>
      <div class="pt-quien">
        <${Avatar} jugador=${quien} tamano="m" />
        <${TextoGrande}>${quien.nombre}<//>
      </div>
      <${Tarjeta}>
        <div class="pt-reto" data-prueba="reto">
          ${reto.emoji && html`<span class="pt-emoji" aria-hidden="true">${reto.emoji}</span>`}
          <${TextoGrande}>${reto.texto}<//>
        </div>
      <//>
      <div class=${`pt-bomba ${leyendo ? 'pt-parada' : vista.rapido ? 'pt-rapida' : ''}`} data-prueba="bomba"
        data-ritmo=${leyendo ? 'parado' : vista.rapido ? 'rapido' : 'normal'} aria-hidden="true">💣</div>
      ${leyendo && html`<p class="suave">🔊 Escucha. La mecha espera.</p>`}
      ${!leyendo && vista.enVozAlta && html`<${BotonVoz} texto=${reto.texto} />`}
      ${!leyendo && html`<p class="suave">Después: ${despues.nombre}</p>`}
    <//>
    <${Pie}>
      ${leyendo
        ? html`<${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'leido' })} prueba="ya-leido">Ya está leído<//>`
        : html`<${Boton} grande alTocar=${() => enviar({ tipo: 'paso' })} prueba="paso">¡Hecho, paso!<//>`}
    <//>`
}

function Explosion({ vista, quien, jugadores, enviar }) {
  return html`
    <${Cuerpo} centrado key="explosion">
      <div class=${vista.vidas ? 'pt-compacta' : ''}><div class="pt-boom" aria-hidden="true">💥</div></div>
      <${TextoGrande}>Le ha explotado a ${quien.nombre}<//>
      ${!vista.vidas && html`<${Avatar} jugador=${quien} tamano="l" />`}
      ${vista.vidas
        ? html`
          <ul class="pt-lista">
            ${jugadores.map((j) => {
              const n = vista.vidas[j.id] - (j.id === quien.id ? 1 : 0)
              return html`<li key=${j.id} class=${j.id === quien.id ? 'pt-pierde' : ''}>
                <span>${j.emoji} ${j.nombre}</span><span aria-label=${`${n} vidas`}>${vidas(n)}</span></li>`
            })}
          </ul>`
        : html`<p>Un punto para todos los demás.</p>`}
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'siguiente' })} prueba="siguiente">
        ${vista.ultima ? 'Ver la clasificación' : 'Siguiente ronda'}<//>
      <${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'anular' })} prueba="anular">Anular: no ha sido justo<//>
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    ${!opciones.eliminacion && html`
      <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${4} max=${15} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`}
    <${Segmentos} etiqueta="Mecha" valor=${opciones.mecha} prueba="mecha"
      ayuda=${{ corta: 'De 12 a 30 segundos', normal: 'De 20 a 60 segundos', larga: 'De 40 a 90 segundos' }[opciones.mecha]}
      opciones=${[{ valor: 'corta', texto: 'Corta' }, { valor: 'normal', texto: 'Normal' }, { valor: 'larga', texto: 'Larga' }]}
      alCambiar=${(mecha) => cambiar({ mecha })} />
    <${Interruptor} etiqueta="Eliminación" ayuda=${`${opciones.vidas} ${opciones.vidas === 1 ? 'vida' : 'vidas'} cada uno: gana quien aguante hasta el final`} valor=${opciones.eliminacion}
      alCambiar=${(eliminacion) => cambiar({ eliminacion })} prueba="eliminacion" />
    ${opciones.eliminacion && html`
      <${Contador} etiqueta="Vidas" valor=${opciones.vidas} min=${1} max=${3} alCambiar=${(vidas) => cambiar({ vidas })} prueba="vidas" />`}`
}
