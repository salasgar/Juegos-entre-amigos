import { sonar } from '../../nucleo/sonido.js'
import { plural, separarEmoji } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, clases, Contador, Cronometro, Cuerpo, Ficha, html, Pie, TextoGrande, useEffect, useLayoutEffect, useRef, useState,
  useRestante,
} from '../../ui/componentes.js'
import { detectar, giroParaLeer, sinReferencia } from './inclinacion.js'

const MODOS = {
  palabras: { icono: '💬', nombre: 'Con palabras', como: 'Describidlo sin decirlo', ayuda: 'Describir sin decir la palabra ni otra de su familia' },
  mimica: { icono: '🙌', nombre: 'Mímica', como: '¡Sin hablar!', ayuda: 'Representarlo sin hablar' },
  tararear: { icono: '🎵', nombre: 'Tararear', como: 'Tarareadla, sin letra', ayuda: 'Tararear la canción, sin letra' },
  sonidos: { icono: '📣', nombre: 'Sonidos', como: 'Solo ruidos', ayuda: 'Solo ruidos, ni palabras ni gestos' },
  mezcla: { icono: '🎲', nombre: 'Mezcla', ayuda: 'Cada carta dice cómo dar la pista' },
}
const DEL_MAZO = { palabras: 'palabras', mimica: 'mimica', canciones: 'tararear', sonidos: 'sonidos' }

// ── Sensor ──
// Donde hace falta permiso (iPhone, y los Chrome recientes) solo se puede pedir dentro de un toque, y vale mientras la
// página esté abierta. Se escucha siempre: donde no hace falta, las lecturas llegan sin más.
const Orientacion = () => globalThis.DeviceOrientationEvent
const hayQuePedir = () => typeof Orientacion()?.requestPermission === 'function'
let permiso = 'sin-pedir' // 'sin-pedir' | 'concedido' | 'denegado'
const estadoDelSensor = () => (!Orientacion() ? 'no-hay' : !hayQuePedir() ? 'listo' : permiso === 'concedido' ? 'listo' : permiso)

async function pedirSensor() {
  try {
    permiso = (await Orientacion().requestPermission()) === 'granted' ? 'concedido' : 'denegado'
  } catch {
    permiso = 'denegado'
  }
}

export function Vista({ vista, jugadores, enviar, reloj }) {
  const quien = jugadores.find((j) => j.id === vista.quien)
  if (vista.fase === 'turno') return html`<${Turno} vista=${vista} quien=${quien} enviar=${enviar} />`
  if (vista.fase === 'resumen') return html`<${Resumen} vista=${vista} quien=${quien} enviar=${enviar} />`
  return html`<${EnLaFrente} key=${vista.turno} vista=${vista} quien=${quien} enviar=${enviar} reloj=${reloj} />`
}

function Turno({ vista, quien, enviar }) {
  const [sensor, setSensor] = useState(estadoDelSensor())
  const modo = MODOS[vista.pistas]
  const activar = async () => {
    await pedirSensor()
    setSensor(estadoDelSensor())
  }
  // «Empezar» también es un toque: si nadie ha pulsado «Activar el sensor», se pide ahí.
  const empezar = async () => {
    if (hayQuePedir() && permiso === 'sin-pedir') await pedirSensor()
    enviar({ tipo: 'comenzar' })
  }
  return html`
    <${Cuerpo} centrado key=${`turno-${vista.turno}`}>
      <${Ficha}>Turno ${vista.turno} de ${vista.turnos}<//>
      <div class="fr-turno entra">
        <span class="suave">Le toca a</span>
        <${Avatar} jugador=${quien} tamano="l" />
        <${TextoGrande}>${quien.nombre}<//>
        <p class="fr-grande">Póntelo en la frente</p>
      </div>
      <${Ficha} icono=${modo.icono}>${modo.nombre} · ${vista.segundos} segundos<//>
      <p class="suave" data-prueba="estado-sensor">${{
        listo: '📱 Inclina al suelo si aciertas y al techo para pasar.',
        'sin-pedir': '📱 Para acertar y pasar inclinando el móvil, activa el sensor. También vale tocar la pantalla.',
        denegado: '📱 No hay permiso para el sensor: que otra persona toque la pantalla.',
        'no-hay': '📱 Este móvil no tiene sensor: que otra persona toque la pantalla.',
      }[sensor]}</p>
    <//>
    <${Pie}>
      ${sensor === 'sin-pedir' && html`<${Boton} tipo="secundario" icono="📱" alTocar=${activar} prueba="sensor">Activar el sensor<//>`}
      <${Boton} grande alTocar=${empezar} prueba="comenzar">Empezar<//>
    <//>`
}

/** La cuenta atrás y el turno de juego: apaisado aunque el giro esté bloqueado. */
function EnLaFrente({ vista, quien, enviar, reloj }) {
  const { fase, carta, plazo } = vista
  const [vertical, setVertical] = useState(window.innerHeight > window.innerWidth)
  const [giro, setGiro] = useState(90)
  const [destello, setDestello] = useState(null) // 'acierto' | 'paso'
  const memoria = useRef(sinReferencia())
  const actual = useRef()
  actual.current = { fase, carta, destello }

  useEffect(() => {
    const medir = () => setVertical(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  function responder(tipo) {
    const { fase, carta, destello } = actual.current
    if (fase !== 'juego' || destello) return
    actual.current = { ...actual.current, destello: tipo }
    setDestello(tipo)
    sonar(tipo === 'acierto' ? 'acierto' : 'tic')
    vibrar(tipo === 'acierto' ? 120 : [60, 60, 60])
    enviar({ tipo, carta: carta.n })
  }
  const alResponder = useRef()
  alResponder.current = responder

  useEffect(() => {
    if (!destello) return
    const id = setTimeout(() => setDestello(null), 600)
    return () => clearTimeout(id)
  }, [destello])

  useEffect(() => {
    const alMoverse = (e) => {
      const lectura = { beta: e.beta, gamma: e.gamma, giroPantalla: screen.orientation?.angle ?? 0 }
      const lado = giroParaLeer(lectura)
      if (lado) setGiro(lado)
      // La postura de referencia es la que tenga al acabar la cuenta atrás.
      if (actual.current.fase !== 'juego') return
      const r = detectar(memoria.current, lectura, performance.now())
      memoria.current = r.memoria
      if (r.gesto) alResponder.current(r.gesto)
    }
    window.addEventListener('deviceorientation', alMoverse)
    return () => window.removeEventListener('deviceorientation', alMoverse)
  }, [])

  return html`
    <div class=${clases('fr-lienzo', vertical && 'fr-girado', vertical && (giro > 0 ? 'fr-hueco-abajo' : 'fr-hueco-arriba'))} style=${{ '--giro': `${giro}deg` }}>
      ${fase === 'cuenta'
        ? html`<${Cuenta} quien=${quien} fin=${plazo.fin} reloj=${reloj} />`
        : html`
          <button type="button" class="fr-zona fr-zona-paso" onClick=${() => responder('paso')} data-prueba="paso">
            <b aria-hidden="true">↷</b><span>Paso</span>
          </button>
          <div class="fr-centro">
            <${Cronometro} fin=${plazo.fin} total=${plazo.total} reloj=${reloj} tamano="s" />
            <${Carta} key=${carta.n} carta=${carta} />
            <p class="fr-como">${MODOS[DEL_MAZO[carta.mazo]].icono} ${MODOS[DEL_MAZO[carta.mazo]].como}</p>
          </div>
          <button type="button" class="fr-zona fr-zona-acierto" onClick=${() => responder('acierto')} data-prueba="acierto">
            <b aria-hidden="true">✔</b><span>Acierto</span>
          </button>`}
      ${destello && html`
        <div class=${`fr-destello fr-destello-${destello}`} data-prueba="destello">${destello === 'acierto' ? '✔ ¡Acierto!' : '↷ Paso'}</div>`}
    </div>`
}

function Cuenta({ quien, fin, reloj }) {
  const segundos = Math.max(1, Math.ceil(useRestante(fin, reloj) / 1000))
  useEffect(() => { sonar('tic') }, [segundos])
  return html`
    <div class="fr-cuenta" data-prueba="cuenta">
      <p>${quien.nombre}, ¡a la frente!</p>
      <b key=${segundos} class="entra">${segundos}</b>
    </div>`
}

/** La palabra, lo más grande que quepa. */
function Carta({ carta }) {
  const { emoji, texto } = separarEmoji(carta.texto)
  const caja = useRef()
  const letra = useRef()
  useLayoutEffect(() => {
    const ajustar = () => {
      const c = caja.current
      const p = letra.current
      let [menos, mas] = [16, Math.max(16, Math.min(c.clientHeight * (emoji ? 0.4 : 0.6), 150))]
      for (let i = 0; i < 9; i++) {
        const medio = (menos + mas) / 2
        p.style.fontSize = `${medio}px`
        const cabe = p.scrollWidth <= p.clientWidth && c.scrollHeight <= c.clientHeight + 1
        if (cabe) menos = medio
        else mas = medio
      }
      p.style.fontSize = `${Math.floor(menos)}px`
    }
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(caja.current)
    return () => observador.disconnect()
  }, [carta.n])
  return html`
    <div class="fr-carta" ref=${caja}>
      ${emoji && html`<span class="fr-emoji" aria-hidden="true">${emoji}</span>`}
      <p ref=${letra} data-prueba="palabra">${texto}</p>
    </div>`
}

function Resumen({ vista, quien, enviar }) {
  const { acertadas, pasadas, sinContestar, ultimo } = vista
  // Puede que alguien esté tocando todavía la pantalla cuando se acaba el tiempo.
  const [listo, setListo] = useState(Boolean(globalThis.__pruebas))
  useEffect(() => {
    sonar('bocina')
    vibrar([200, 80, 200])
    const id = setTimeout(() => setListo(true), 1000)
    return () => clearTimeout(id)
  }, [])
  const lista = (cartas, icono, de) => cartas.map((c, i) => html`
    <li key=${`${de}-${c}`}>
      <button type="button" class="fr-carta-resumen" onClick=${() => { if (listo) enviar({ tipo: 'cambiar', lista: de, i }) }} data-prueba=${`cambiar-${de}`}
        aria-label=${`${c}: ${de === 'acertadas' ? 'acierto, tocar para pasarla a paso' : 'paso, tocar para pasarla a acierto'}`}>
        <span aria-hidden="true">${icono}</span> ${c}
      </button>
    </li>`)
  return html`
    <${Cuerpo} centrado key=${`resumen-${vista.turno}`}>
      <${Avatar} jugador=${quien} tamano="l" />
      <${TextoGrande}>${quien.nombre}: ${plural(acertadas.length, 'acierto')}<//>
      ${acertadas.length + pasadas.length + (sinContestar ? 1 : 0) === 0
        ? html`<p class="suave">Esta vez no ha habido suerte.</p>`
        : html`
          <ul class="fr-lista" data-prueba="resumen">
            ${lista(acertadas, '✅', 'acertadas')}
            ${lista(pasadas, '↷', 'pasadas')}
            ${sinContestar && html`<li class="fr-sin-contestar" data-prueba="sin-contestar"><span aria-hidden="true">⏳</span> ${sinContestar} <small>(sin contestar)</small></li>`}
          </ul>
          ${acertadas.length + pasadas.length > 0 && html`<p class="suave centro"><small>Toca una carta para cambiarla entre acierto y paso.</small></p>`}`}
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!listo} alTocar=${() => enviar({ tipo: 'seguir' })} prueba="seguir">
        ${ultimo ? 'Ver la clasificación' : 'Siguiente turno'}
      <//>
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <div class="fr-opciones">
      <span class="etiqueta">Cómo se dan las pistas</span>
      <div class="fr-modos" role="radiogroup" aria-label="Cómo se dan las pistas">
        ${Object.entries(MODOS).map(([valor, m]) => html`
          <button type="button" role="radio" key=${valor} aria-checked=${opciones.pistas === valor ? 'true' : 'false'}
            onClick=${() => cambiar({ pistas: valor })} data-prueba=${`pistas-${valor}`}>
            <span aria-hidden="true">${m.icono}</span> ${m.nombre}
          </button>`)}
      </div>
      <small class="suave">${MODOS[opciones.pistas]?.ayuda}</small>
    </div>
    <${Contador} etiqueta="Turnos por jugador" valor=${opciones.turnos} min=${1} max=${3} alCambiar=${(turnos) => cambiar({ turnos })} prueba="turnos" />`
}
