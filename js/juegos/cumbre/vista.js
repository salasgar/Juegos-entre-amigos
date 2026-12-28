// La Cumbre: lo que se ve y se toca. La lógica está en motor.js.
import { infoTema } from '../../nucleo/preguntas.js'
import { sonar } from '../../nucleo/sonido.js'
import { separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import { decir } from '../../nucleo/voz.js'
import {
  Avatar, Boton, BotonVoz, clases, Confeti, Contador, Cronometro, Cuerpo, Ficha, html, Pie, Segmentos, Tarjeta, TextoGrande, useEffect,
  useLectura,
} from '../../ui/componentes.js'
import { ListaHechos } from '../../ui/espera.js'

export function Vista(props) {
  const { vista, yo, jugadores } = props
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const Fase = { montana: Montana, lectura: Pregunta, pregunta: Pregunta, grupo: Grupo, respuesta: Respuesta }[vista.fase]
  // La lectura y la pregunta comparten `key`: no se vuelve a montar al empezar el tiempo.
  const fase = vista.fase === 'lectura' ? 'pregunta' : vista.fase
  return Fase && html`<${Fase} key=${`${fase}-${vista.vuelta}-${vista.quien}-${vista.pregunta?.p}-${yo?.id}`} ...${props}
    jugador=${jugador} quien=${jugador(vista.quien)} soyYo=${!!yo && yo.id === vista.quien} />`
}

// ───────────────────────── La montaña ─────────────────────────

function Dibujo({ vista, jugadores }) {
  const alturas = Array.from({ length: vista.alturas + 1 }, (_, i) => vista.alturas - i)
  return html`
    <div class="cu-montana" data-prueba="montana">
      <div class="cu-roca" aria-hidden="true"><div class="cu-nieve" /></div>
      ${alturas.map((h) => {
        const campamento = vista.campamentos.includes(h)
        const cima = h === vista.alturas
        const aqui = jugadores.filter((j) => vista.altura[j.id] === h)
        return html`
          <div key=${h} class=${clases('cu-fila', campamento && 'cu-campamento', cima && 'cu-cima')} data-altura=${h}>
            <span class="cu-marca">
              <span aria-hidden="true">${cima ? '🚩' : campamento ? '⛺' : ''}</span>${h === 0 ? 'Base' : h}
            </span>
            <span class="cu-escaladores">
              ${aqui.map((j) => html`
                <span key=${j.id} class=${clases('cu-escalador', j.id === vista.quien && !vista.acabada && 'cu-turno', vista.cuerdas[j.id] === 0 && 'cu-fuera')}
                  style=${{ background: j.color }} role="img" aria-label=${`${j.nombre}, altura ${h}`} data-nombre=${j.nombre}>${j.emoji}</span>`)}
            </span>
          </div>`
      })}
    </div>`
}

const cordada = (n) => (n === 0 ? 'sin cuerdas' : n === 1 ? '1 cuerda' : `${n} cuerdas`)

const Cordadas = ({ vista, jugadores }) => html`
  <ul class="cu-lista">
    ${jugadores.map((j) => html`
      <li key=${j.id} class=${clases(j.id === vista.quien && !vista.acabada && 'cu-activo')} data-nombre=${j.nombre}>
        <${Avatar} jugador=${j} tamano="s" />
        <span class="cu-nombre">${j.nombre}</span>
        <small>${vista.altura[j.id] === vista.alturas ? '🚩 ¡Arriba!' : `Altura ${vista.altura[j.id]}`}</small>
        <small>${cordada(vista.cuerdas[j.id])}</small>
      </li>`)}
  </ul>`

function Montana({ vista, jugadores, quien, soyYo, enviar, modo, esAnfitrion }) {
  const enSala = modo === 'sala'
  const { acabada } = vista
  const titulo = acabada ? '¡Se acabó la subida!' : enSala && soyYo ? '¡Te toca!' : `Le toca a ${quien.nombre}`
  return html`
    <${Cuerpo} key="montana">
      <div class="centro cu-cabeza">
        <h2 data-prueba="turno">${titulo}</h2>
        ${!acabada && html`<small>Vuelta ${vista.vuelta}</small>`}
      </div>
      <${Dibujo} vista=${vista} jugadores=${jugadores} />
      <${Cordadas} vista=${vista} jugadores=${jugadores} />
    <//>
    <${Pie}>
      ${acabada
        ? esAnfitrion
          ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'clasificacion' })} prueba="clasificacion">Ver la clasificación<//>`
          : html`<p class="centro suave">Quien dirige la partida enseña la clasificación.</p>`
        : !enSala || soyYo
          ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'empezar' })} prueba="empezar-turno">¡A por la pregunta!<//>`
          : esAnfitrion
            ? html`
              <${Boton} tipo="secundario" alTocar=${() => enviar({ tipo: 'empezar' })} prueba="empezar-turno">Empezar su turno<//>
              <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Saltar su turno<//>`
            : html`<p class="centro suave">Cuando esté, ${quien.nombre} pide su pregunta.</p>`}
      ${!acabada && enSala && soyYo && esAnfitrion && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Saltar mi turno<//>`}
    <//>`
}

// ───────────────────────── La pregunta ─────────────────────────

const Encabezado = ({ vista, quien, children }) => {
  const tema = infoTema(vista.pregunta.tema)
  return html`
    <div class="cu-encabezado">
      <span class="cu-quien">
        <${Avatar} jugador=${quien} tamano="s" />
        <span class="cu-quien-datos"><b>${quien.nombre}</b><small>Altura ${vista.altura[quien.id]} · ${cordada(vista.cuerdas[quien.id])}</small></span>
      </span>
      ${children}
    </div>
    <div class="cu-tema"><${Ficha} icono=${tema.icono} color=${tema.color}>${tema.nombre}<//></div>`
}

/** Las cuatro respuestas. `marcar` = { correcta, elegida } al resolver; `alElegir` solo si se pueden tocar. */
function Respuestas({ vista, alElegir, elegida, marcar }) {
  const peque = vista.pregunta.nivel === 1
  return html`
    <div class=${clases('cu-opciones', peque && 'cu-opciones-peque')}>
      ${vista.pregunta.opciones.map((opcion, i) => {
        const fuera = vista.ocultas.includes(i)
        const { emoji, texto } = separarEmoji(opcion)
        const porcentaje = !fuera && vista.porcentajes ? vista.porcentajes[i] : null
        const bien = marcar && i === marcar.correcta
        const mal = marcar && i === marcar.elegida && i !== marcar.correcta
        return html`
          <button type="button" key=${i} data-prueba=${`opcion-${i}`} disabled=${fuera || !alElegir}
            class=${clases('cu-opcion', fuera && 'cu-oculta', elegida === i && 'cu-elegida', bien && 'cu-bien', mal && 'cu-mal', marcar && !bien && !mal && 'cu-resto')}
            aria-label=${fuera ? 'Quitada' : undefined} aria-pressed=${elegida === i ? 'true' : undefined}
            onClick=${() => { sonar('toque'); alElegir(i) }}>
            ${fuera
              ? html`<span>—</span>`
              : html`
                ${emoji && html`<span class="cu-emoji" aria-hidden="true">${emoji}</span>`}
                <span class="cu-texto">${texto}</span>`}
            ${porcentaje !== null && html`<b class="cu-porcentaje">${porcentaje} %</b>`}
            ${bien && html`<b aria-label="Correcta">✔</b>`}
            ${mal && html`<b aria-label="No era">✘</b>`}
          </button>`
      })}
    </div>`
}

const paraLeer = (vista) => [vista.pregunta.p, ...vista.pregunta.opciones.filter((_, i) => !vista.ocultas.includes(i))].join('. ')

const COMODINES = [
  { cual: 'mitad', icono: '✂️', texto: 'Mitad' },
  { cual: 'grupo', icono: '👥', texto: 'El grupo' },
  { cual: 'cambio', icono: '🔄', texto: 'Cambio' },
]

function Pregunta({ vista, yo, jugadores, quien, soyYo, enviar, modo, esAnfitrion, reloj }) {
  const enSala = modo === 'sala'
  const leyendo = vista.fase === 'lectura'
  const meToca = !enSala || soyYo
  const { p, nivel } = vista.pregunta
  useLectura(paraLeer(vista), { activa: leyendo && meToca, alAcabar: () => enviar({ tipo: 'leido' }) })
  return html`
    <${Cuerpo} key="pregunta">
      <${Encabezado} vista=${vista} quien=${quien}>
        ${leyendo
          ? html`<span class="cu-oido" role="img" aria-label="Escucha">👂</span>`
          : html`<${Cronometro} fin=${vista.plazo.fin} total=${vista.plazo.total} reloj=${reloj} tamano="s" conSonido=${meToca} />`}
      <//>
      <div class="centro pila">
        <${TextoGrande} clase=${clases('cu-pregunta', nivel === 1 && 'cu-pregunta-peque')}>${p}<//>
        ${nivel === 1 && !leyendo && html`<div><${BotonVoz} texto=${paraLeer(vista)} /></div>`}
      </div>
      <${Respuestas} vista=${vista} alElegir=${meToca && !leyendo ? (i) => enviar({ tipo: 'responder', i }) : null} />
      ${!meToca && html`<p class="centro suave">${leyendo ? `${quien.nombre} está escuchando la pregunta.` : `${quien.nombre} está pensando…`}</p>`}
    <//>
    <${Pie} fila=${meToca && !leyendo}>
      ${meToca && leyendo && html`<${Boton} grande alTocar=${() => enviar({ tipo: 'leido' })} prueba="leido">Ya está leído<//>`}
      ${meToca && !leyendo && COMODINES.map(({ cual, icono, texto }) => html`
        <button type="button" key=${cual} class="cu-comodin" data-prueba=${`comodin-${cual}`}
          disabled=${!vista.comodines[quien.id][cual] || (cual === 'grupo' && enSala && jugadores.length < 2)}
          onClick=${() => { sonar('toque'); enviar({ tipo: 'comodin', cual }) }}>
          <span aria-hidden="true">${icono}</span><small>${texto}</small>
        </button>`)}
      ${!meToca && esAnfitrion && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Saltar su turno<//>`}
    <//>`
}

// ───────────────────────── El grupo ─────────────────────────

function Grupo({ vista, yo, jugadores, quien, soyYo, enviar, modo, esAnfitrion, reloj }) {
  const enSala = modo === 'sala'
  const voto = enSala && !soyYo
  const otros = jugadores.filter((j) => j.id !== quien.id)
  return html`
    <${Cuerpo} key="grupo">
      <${Encabezado} vista=${vista} quien=${quien}>
        ${enSala && html`<${Cronometro} fin=${vista.plazo.fin} total=${vista.plazo.total} reloj=${reloj} tamano="s" />`}
      <//>
      <h2 class="centro">👥 ${voto
        ? `¿Qué dirías tú? Ayuda a ${quien.nombre}`
        : enSala ? 'El grupo está votando…' : 'A la de tres, que cada uno diga la suya'}</h2>
      <div class="centro pila">
        <${TextoGrande} clase="cu-pregunta">${vista.pregunta.p}<//>
        <div><${BotonVoz} texto=${paraLeer(vista)} /></div>
      </div>
      <${Respuestas} vista=${vista} elegida=${voto ? vista.miVoto : null} alElegir=${voto ? (i) => enviar({ tipo: 'votar', i }) : null} />
      ${voto && vista.miVoto !== null && html`<p class="centro suave" data-prueba="votado">Voto enviado. Puedes cambiarlo.</p>`}
      ${enSala && !voto && html`<${ListaHechos} jugadores=${otros} hechos=${vista.hanVotado} />`}
    <//>
    <${Pie}>
      ${!enSala && html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir-grupo">Ya lo han dicho<//>`}
      ${enSala && esAnfitrion && html`<${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación ya<//>`}
    <//>`
}

// ───────────────────────── La respuesta ─────────────────────────

/** La frase de lo que ha pasado en la montaña. Sin nombre, a quien ha respondido: «Subes…». */
function consecuencia(vista, nombre) {
  const { como, antes, ahora, id } = vista.ultima
  const [ha, sube, queda, pierde, su] = nombre
    ? [`${nombre} ha`, `${nombre} sube`, `${nombre} se queda`, `${nombre} pierde`, 'su']
    : ['Has', 'Subes', 'Te quedas', 'Pierdes', 'tu']
  if (como === 'acierto') return ahora === vista.alturas ? `¡${ha} llegado a la cumbre!` : `${sube} a la altura ${ahora}.`
  if (vista.cuerdas[id] === 0) return `${queda} sin cuerdas en ${ahora === 0 ? 'la base' : `la altura ${ahora}`}.`
  if (antes === ahora) return `${pierde} una cuerda y ${nombre ? 'sigue' : 'sigues'} ${ahora === 0 ? 'en la base' : `en ${su} campamento`}.`
  return `${pierde} una cuerda y ${nombre ? 'vuelve' : 'vuelves'} ${ahora === 0 ? 'a la base' : `al campamento de la altura ${ahora}`}.`
}

const TITULOS = { acierto: ['✅', '¡Correcto!'], fallo: ['❌', 'No era esa'], tiempo: ['⏰', '¡Se acabó el tiempo!'] }

function Respuesta({ vista, quien, soyYo, enviar, modo, esAnfitrion }) {
  const { como, ahora } = vista.ultima
  const [icono, titulo] = TITULOS[como]
  const cima = como === 'acierto' && ahora === vista.alturas
  const buena = separarEmoji(vista.pregunta.opciones[vista.correcta]).texto
  useEffect(() => {
    sonar(como === 'acierto' ? (cima ? 'fanfarria' : 'acierto') : 'fallo')
    vibrar(como === 'acierto' ? 80 : [120, 60, 120])
    // Quien aún no lee oye lo que ha pasado.
    if (vista.pregunta.nivel === 1 && (modo === 'mesa' || soyYo)) decir(como === 'acierto' ? '¡Muy bien!' : `Era: ${buena}`)
  }, [])
  return html`
    <${Cuerpo} centrado key="respuesta">
      ${cima && html`<${Confeti} />`}
      <div class="cu-veredicto entra"><span aria-hidden="true">${icono}</span><h2 data-prueba="veredicto">${titulo}</h2></div>
      <p class="cu-consecuencia">${consecuencia(vista, soyYo && modo === 'sala' ? null : quien.nombre)}</p>
      <p class="cu-pregunta-resuelta">${vista.pregunta.p}</p>
      <${Respuestas} vista=${vista} marcar=${{ correcta: vista.correcta, elegida: vista.elegida }} />
      ${vista.e && html`<${Tarjeta} clase="cu-dato"><p>💡 ${vista.e}</p><//>`}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">Seguir<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa al siguiente turno.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Segmentos} etiqueta="La montaña" valor=${opciones.alturas} prueba="alturas"
      ayuda=${opciones.alturas === 7 ? 'Partida más corta' : 'Partida completa'}
      opciones=${[{ valor: 7, texto: '7 alturas' }, { valor: 10, texto: '10 alturas' }]}
      alCambiar=${(alturas) => cambiar({ alturas })} />
    <${Contador} etiqueta="Vueltas como máximo" ayuda="Si nadie llega arriba, la partida acaba aquí" valor=${opciones.vueltas} min=${5} max=${14}
      alCambiar=${(vueltas) => cambiar({ vueltas })} prueba="vueltas" />`
}
