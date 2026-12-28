import { infoTema, TEMAS } from '../../nucleo/preguntas.js'
import { sonar } from '../../nucleo/sonido.js'
import { enumerar, separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import { decir } from '../../nucleo/voz.js'
import {
  Avatar, Boton, BotonVoz, clases, Contador, Cronometro, Cuerpo, Dialogo, estiloAcento, Ficha, html, Marcador, Pie,
  useEffect, useLectura, useMemo, useRestante, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { DECIDIR, GIRO } from './motor.js'

// Chrome saca un error por la consola si se vibra sin haber tocado antes la pantalla (al recargar la página).
const temblar = (patron) => { if (globalThis.navigator?.userActivation?.hasBeenActive !== false) vibrar(patron) }

export function Vista(props) {
  const { vista, yo } = props
  const Fase = { turno: Turno, tema: Tema, pregunta: Pregunta, solucion: Solucion }[vista.fase]
  // Una `key` por fase, ronda y jugador: así no se queda en pantalla nada de lo anterior.
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.ronda}-${yo?.id}`} ...${props} />`
}

const Ronda = ({ vista }) => html`
  <div class="sb-cabecera">
    <${Ficha}>${vista.final ? '🏁 Gran final' : `Ronda ${vista.ronda} de ${vista.rondas}`}<//>
    ${vista.final && html`<${Ficha} clase="sb-doble">¡Todo vale doble!<//>`}
  </div>`

const FichaTema = ({ tema }) => html`<${Ficha} icono=${infoTema(tema).icono} color=${infoTema(tema).color}>${infoTema(tema).nombre}<//>`

function Turno({ vista, yo, enviar }) {
  return html`
    <${Cuerpo} centrado key="turno">
      <${Ronda} vista=${vista} />
      <${Avatar} jugador=${yo} tamano="xl" />
      <h2 class="sb-turno">Le toca a ${yo.nombre}</h2>
      <p class="suave">Coge el móvil y gira la ruleta.</p>
    <//>
    <${Pie}><${Boton} grande icono="🎡" alTocar=${() => enviar({ tipo: 'girar' })} prueba="girar">Girar la ruleta<//><//>`
}

// ── La ruleta ──

const SECTOR = 360 / TEMAS.length
const FONDO_RULETA = `conic-gradient(${TEMAS.map((t, i) => `${t.color} ${i * SECTOR}deg ${(i + 1) * SECTOR}deg`).join(', ')})`

/** Gira hasta dejar arriba el tema que toca. `ido`: milisegundos que ya llevaba girando (al recargar). */
function Ruleta({ tema, restante }) {
  const ido = useMemo(() => GIRO - Math.min(GIRO, restante), [])
  const i = TEMAS.findIndex((t) => t.id === tema)
  const fin = 360 * 4 - (i + 0.5) * SECTOR
  return html`
    <div class="sb-ruleta" aria-hidden="true">
      <div class="sb-flecha">▼</div>
      <div class="sb-rueda" style=${{ background: FONDO_RULETA, '--fin': `${fin}deg`, animationDelay: `${-ido}ms`, animationDuration: `${GIRO}ms` }}>
        ${TEMAS.map((t, n) => html`<span key=${t.id} style=${{ transform: `rotate(${(n + 0.5) * SECTOR}deg)` }}><b>${t.icono}</b></span>`)}
      </div>
    </div>`
}

function Tema({ vista, yo, enviar, modo, esAnfitrion, reloj }) {
  const restante = useRestante(vista.cae, reloj)
  const cayo = restante === 0
  const { nombre, icono, color } = infoTema(vista.tema)
  useEffect(() => { if (cayo) { sonar('acierto'); temblar(60) } }, [cayo])
  useLectura(nombre, { activa: cayo && yo.nivel === 1 })
  const mesa = modo === 'mesa'
  const juega = vista.juega
  return html`
    <${Cuerpo} centrado key="tema">
      <${Ronda} vista=${vista} />
      ${mesa && html`<h2>Turno de ${yo.nombre}</h2>`}
      <${Ruleta} tema=${vista.tema} restante=${restante} />
      <p class="sb-tema" style=${estiloAcento(color)} data-prueba="tema" role="status">
        <span>${cayo ? `${icono} ${nombre}` : 'Girando…'}</span>
      </p>
      ${!mesa && cayo && html`<${Cronometro} fin=${vista.fin} total=${DECIDIR} reloj=${reloj} tamano="s" />`}
      ${cayo && !vista.final && html`
        <p class="suave">${juega
          ? '¡Vas a por el doble! Si fallas, pierdes 50.'
          : vista.comodines > 0 ? `¿Te la juegas? ${vista.comodines === 1 ? 'Te queda 1' : `Te quedan ${vista.comodines}`}.` : 'Ya has gastado tus dos «Me la juego».'}</p>`}
    <//>
    <${Pie}>
      ${!vista.final && html`
        <${Boton} tipo=${juega ? 'si' : 'secundario'} icono="🎲" desactivado=${!cayo || vista.comodines <= 0}
          alTocar=${() => enviar({ tipo: 'juego', si: !juega })} prueba="juego">${juega ? '¡Me la juego! ✓' : 'Me la juego'}<//>`}
      ${mesa && html`
        <${Boton} grande desactivado=${!cayo} alTocar=${() => enviar({ tipo: 'seguir' })} prueba="ver-pregunta">Ver mi pregunta<//>`}
      ${!mesa && esAnfitrion && cayo && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Ir ya a las preguntas<//>`}
    <//>`
}

// ── La pregunta ──

function Pregunta({ vista, yo, jugadores, enviar, modo, esAnfitrion, reloj }) {
  const peque = vista.nivel === 1
  const { pregunta, leyendo } = vista
  const lectura = pregunta ? `${pregunta.p} ${enumerar(pregunta.opciones.map((o) => separarEmoji(o).texto))}.` : ''
  useLectura(lectura, { activa: peque && leyendo, alAcabar: () => enviar({ tipo: 'leido' }) })

  if (modo === 'sala' && (vista.contestado || !pregunta)) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.hechos} esAnfitrion=${esAnfitrion}
        alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Ronda} vista=${vista} />
        <${FichaTema} tema=${vista.tema} />
      <//>`
  }
  if (!pregunta) return null
  return html`
    <${Cuerpo} key="pregunta">
      <${Ronda} vista=${vista} />
      <div class="sb-marco">
        <${FichaTema} tema=${vista.tema} />
        ${vista.juega && html`<${Ficha} icono="🎲" clase="sb-doble">Te la juegas<//>`}
      </div>
      <div class="sb-reloj">
        ${leyendo
          ? html`<span class="sb-oreja" data-prueba="leyendo">👂 Escucha…</span>`
          : html`<${Cronometro} fin=${vista.fin} total=${vista.total} reloj=${reloj} tamano="m" />`}
        ${peque && !leyendo && html`<${BotonVoz} texto=${lectura} />`}
      </div>
      <h2 class="sb-pregunta" data-prueba="pregunta">${pregunta.p}</h2>
      <div class=${clases('sb-opciones', peque && 'sb-peque')}>
        ${pregunta.opciones.map((o, i) => {
          const { emoji, texto } = peque ? separarEmoji(o) : { emoji: '', texto: o }
          return html`
            <button type="button" key=${i} data-prueba=${`opcion-${i}`} onClick=${() => { sonar('toque'); enviar({ tipo: 'responder', opcion: i }) }}>
              ${emoji && html`<span class="sb-emoji" aria-hidden="true">${emoji}</span>`}<span>${texto}</span>
            </button>`
        })}
      </div>
    <//>
    ${modo === 'sala' && esAnfitrion && html`
      <${Pie}><${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la pregunta ya<//><//>`}`
}

// ── La solución ──

const conSigno = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

function Respuesta({ r, deOtro }) {
  return html`
    <div class="sb-solucion">
      <p class="sb-enunciado">${r.p}</p>
      <ul class="sb-respuestas">
        ${r.opciones.map((o, i) => (i === r.correcta || i === r.elegida) && html`
          <li key=${i} class=${i === r.correcta ? 'sb-buena' : 'sb-mala'}>
            <span aria-label=${i === r.correcta ? 'Correcta' : 'Incorrecta'}>${i === r.correcta ? '✔' : '✘'}</span>
            <span data-prueba=${i === r.correcta ? 'correcta' : undefined}>${o}</span>
            ${i === r.elegida && html`<small>${deOtro ? 'Su respuesta' : 'Tu respuesta'}</small>`}
          </li>`)}
      </ul>
      ${r.elegida === null && html`<p class="suave">Sin respuesta a tiempo.</p>`}
      ${r.e && html`<p class="sb-explica">💡 ${r.e}</p>`}
    </div>`
}

function Solucion({ vista, yo, jugadores, enviar, modo, esAnfitrion }) {
  const [mirando, setMirando] = useState(null)
  const mio = vista.resultados[yo.id]
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const titulo = !mio ? 'Solución' : mio.acierto ? '¡Correcto!' : mio.elegida === null ? '¡Tiempo!' : 'Esta vez no'
  useEffect(() => {
    sonar(mio?.acierto ? 'acierto' : 'fallo')
    temblar(mio?.acierto ? 120 : [80, 60, 80])
  }, [])
  const paraPeque = mio && yo.nivel === 1
  useLectura(paraPeque ? `${mio.acierto ? '¡Muy bien!' : 'La respuesta era:'} ${separarEmoji(mio.opciones[mio.correcta]).texto}` : '')

  const ultima = vista.final && (modo === 'sala' || yo.id === jugadores[jugadores.length - 1].id)
  const siguiente = ultima ? 'Ver quién gana' : modo === 'sala' ? 'Siguiente ronda' : 'Siguiente turno'
  const orden = [...jugadores].sort((a, b) => vista.puntos[b.id] - vista.puntos[a.id])
  return html`
    <${Cuerpo} key="solucion">
      <${Ronda} vista=${vista} />
      ${mio && html`
        <div class=${clases('sb-veredicto entra', mio.acierto ? 'sb-bien' : 'sb-mal')}>
          <h2 data-prueba="veredicto">${titulo}</h2>
          <strong data-prueba="ganados">${conSigno(mio.puntos)}</strong>
          ${mio.racha > 1 && html`<small>Racha de ${mio.racha} 🔥</small>`}
        </div>
        <${Respuesta} r=${mio} />`}
      ${modo === 'sala'
        ? html`
          <h2>Todos</h2>
          <p class="suave sb-pista">Toca a alguien para ver qué le preguntaron.</p>
          <ul class="sb-todos" data-prueba="todos">
            ${orden.map((j) => {
              const r = vista.resultados[j.id]
              return html`
                <li key=${j.id}>
                  <button type="button" data-prueba=${`ver-${j.id}`} data-nombre=${j.nombre} data-puntos=${vista.puntos[j.id]}
                    class=${clases(j.id === yo.id && 'sb-yo')} onClick=${() => setMirando(j.id)}>
                    <${Avatar} jugador=${j} tamano="s" />
                    <span class="sb-nombre">${j.nombre}</span>
                    <span class=${r.acierto ? 'sb-si' : 'sb-no'} aria-label=${r.acierto ? 'Acierto' : 'Fallo'}>${r.acierto ? '✔' : '✘'}</span>
                    <span class="sb-ganados">${r.juega ? '🎲' : ''}${conSigno(r.puntos)}</span>
                    <b>${vista.puntos[j.id]}</b>
                  </button>
                </li>`
            })}
          </ul>`
        : html`<${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo.id} />`}
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">${siguiente}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente.</p>`}
    <//>
    ${mirando && html`
      <${Dialogo} titulo=${`La pregunta de ${jugador(mirando).nombre}`} alCerrar=${() => setMirando(null)}>
        <${Respuesta} r=${vista.resultados[mirando]} deOtro />
        <${Boton} alTocar=${() => setMirando(null)} prueba="cerrar-pregunta">Cerrar<//>
      <//>`}`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Contador} etiqueta="Rondas" ayuda="En cada una, una pregunta para cada jugador" valor=${opciones.rondas} min=${5} max=${15}
      alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`
}
