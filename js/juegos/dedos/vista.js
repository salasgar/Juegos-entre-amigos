import { colorTexto } from '../../nucleo/jugadores.js'
import { sonar } from '../../nucleo/sonido.js'
import { enumerar } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, clases, Contador, Cuerpo, Ficha, html, Interruptor, ListaJugadores, Pie, useEffect, useLectura, useReducer, useRef,
  useState,
} from '../../ui/componentes.js'
import { instanteBueno, nivelDeBarra } from './motor.js'

const GRUPOS = {
  animales: { dibujo: '🐶', uno: 'un animal' },
  frutas: { dibujo: '🍎', uno: 'una fruta' },
  vehiculos: { dibujo: '🚗', uno: 'un vehículo' },
  caras: { dibujo: '😀', uno: 'una cara' },
}

const PRUEBAS = {
  semaforo: { nombre: 'Semáforo', dibujo: () => '🔴➜🟢', que: () => 'Toca cuando se ponga verde' },
  cuenta: { nombre: 'Cuenta a ciegas', dibujo: () => '⏱️ 0', que: () => 'Toca justo en el cero' },
  intruso: { nombre: 'El intruso', dibujo: (g) => `👀 ${GRUPOS[g].dibujo}`, que: (g) => `Toca cuando veas ${GRUPOS[g].uno}` },
  machaca: { nombre: 'Machaca', dibujo: () => '👆👆👆', que: () => 'Toca muy deprisa' },
  suelta: { nombre: 'Suelta a tiempo', dibujo: () => '👇➜✋', que: () => 'Aguanta y suelta antes de que se llene' },
  verdad: { nombre: '¿Verdad?', dibujo: () => '❌➜✅', que: () => 'Toca cuando sea verdad' },
}

export function Vista({ vista, jugadores, enviar }) {
  if (vista.fase === 'resultado') return html`<${Resultado} key=${`r-${vista.ronda}`} vista=${vista} jugadores=${jugadores} enviar=${enviar} />`
  if (vista.fase === 'anuncio') return html`<${Anuncio} key=${`a-${vista.ronda}`} vista=${vista} jugadores=${jugadores} />`
  return html`<${Prueba} key=${`j-${vista.ronda}`} vista=${vista} jugadores=${jugadores} enviar=${enviar} />`
}

// ───────────────────────── Las zonas ─────────────────────────

// Dónde va cada zona (en el sentido de las agujas del reloj) y cuánto se gira para quien se sienta en ese borde.
const DISPOSICION = {
  2: [['1 / 1 / 2 / 3', 180], ['2 / 1 / 3 / 3', 0]],
  3: [['1 / 1 / 2 / 3', 180], ['2 / 2', 0], ['2 / 1', 0]],
  4: [['1 / 1', 180], ['1 / 2', 180], ['2 / 2', 0], ['2 / 1', 0]],
  5: [['1 / 1', 180], ['1 / 2', 180], ['2 / 2', -90], ['3 / 1 / 4 / 3', 0], ['2 / 1', 90]],
  6: [['1 / 1', 180], ['1 / 2', 180], ['2 / 2', -90], ['3 / 2', 0], ['3 / 1', 0], ['2 / 1', 90]],
}

function Arena({ jugadores, puntos, fase, zona }) {
  const sitios = DISPOSICION[jugadores.length]
  const ref = useRef()
  // Ni desplazamiento, ni zoom con dos dedos, ni menú al mantener pulsado.
  useEffect(() => {
    const no = (e) => e.preventDefault()
    const cuales = ['touchmove', 'contextmenu', 'gesturestart']
    for (const tipo of cuales) ref.current.addEventListener(tipo, no, { passive: false })
    return () => { for (const tipo of cuales) ref.current?.removeEventListener(tipo, no) }
  }, [])
  return html`
    <div class=${`dd-arena dd-n${jugadores.length}`} ref=${ref} data-prueba="arena" data-fase=${fase}>
      ${jugadores.map((j, i) => {
        const [area, giro] = sitios[i]
        const { estado, contenido, ...manos } = zona(j)
        return html`
          <div key=${j.id} class="dd-zona" data-prueba=${`zona-${j.id}`} data-estado=${estado}
            style=${{ gridArea: area, background: j.color, color: colorTexto(j.color) }} ...${manos}>
            <div class=${clases('dd-giro', Math.abs(giro) === 90 && 'dd-lado')} style=${{ transform: `translate(-50%, -50%) rotate(${giro}deg)` }}>
              <div class=${clases('dd-dentro', giro === 90 && 'dd-libra')}>
                <p class="dd-quien"><span aria-hidden="true">${j.emoji}</span> <b>${j.nombre}</b> <small>${puntos[j.id]}</small></p>
                <div class="dd-senal">${contenido}</div>
              </div>
            </div>
          </div>`
      })}
    </div>`
}

function Anuncio({ vista, jugadores }) {
  const { nombre, dibujo, que } = PRUEBAS[vista.prueba]
  const instruccion = que(vista.grupo)
  useLectura(instruccion)
  useEffect(() => { sonar('redoble') }, [])
  return html`
    <${Arena} jugadores=${jugadores} puntos=${vista.puntos} fase="anuncio" zona=${() => ({
      contenido: html`
        <span class="dd-dibujo" aria-hidden="true">${dibujo(vista.grupo)}</span>
        <strong class="dd-titulo">${nombre}</strong>
        <span class="dd-que dd-instruccion">${instruccion}</span>`,
    })} />`
}

// ───────────────────────── Jugar ─────────────────────────

/** Lo que se espera, como mucho, después de la señal buena a que toquen los demás. */
const MARGEN = { semaforo: 4000, cuenta: 3000, intruso: 4000, verdad: 6000 }
/** «Suelta a tiempo» espera esto a que estén todos los dedos puestos. */
const ESPERA_DEDOS = 8000
/** Lo que se queda la pantalla antes de enseñar el resultado, para ver qué ha pasado. */
const PAUSA = 900

const ahora = () => performance.now()

/** Repinta en cada fotograma. */
function useFotograma() {
  const [, repintar] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    let id = requestAnimationFrame(function paso() {
      repintar()
      id = requestAnimationFrame(paso)
    })
    return () => cancelAnimationFrame(id)
  }, [])
}

function Prueba({ vista, jugadores, enviar }) {
  const { prueba, params, ronda } = vista
  const suelta = prueba === 'suelta'
  useFotograma()
  const m = useRef(null)
  // Con «Salir» o la ayuda delante, la prueba no corre: al quitarlos empieza de nuevo, con los mismos parámetros.
  const tapada = Boolean(document.querySelector('dialog[open]'))
  if (tapada) m.current = null
  m.current ??= {
    montada: ahora(),
    inicio: suelta ? null : ahora(), // cuándo empezó la prueba
    visto: 0, // el instante de la prueba que está pintado
    toques: Object.fromEntries(jugadores.map((j) => [j.id, []])),
    hecho: {}, // id → 'bien' | 'mal'
    dedos: {}, // id → pointerId de quien está apoyando (solo «Suelta a tiempo»)
    fin: null,
    enviado: false,
  }
  const d = m.current
  const t = d.inicio === null ? 0 : ahora() - d.inicio
  d.visto = t
  const bueno = ['semaforo', 'intruso', 'verdad'].includes(prueba) ? instanteBueno(prueba, params) : null

  // ¿Ha acabado? Se mira en cada fotograma.
  useEffect(() => {
    if (d.enviado || tapada) return
    if (d.inicio === null) {
      const todos = jugadores.every((j) => j.id in d.dedos)
      if (todos || ahora() - d.montada >= ESPERA_DEDOS) {
        d.inicio = ahora()
        for (const j of jugadores) if (!(j.id in d.dedos)) d.hecho[j.id] = 'mal'
        sonar('tic')
      }
      return
    }
    if (d.fin === null) {
      const todos = jugadores.every((j) => d.hecho[j.id])
      const acabada = {
        machaca: () => t > params.total + 100,
        suelta: () => todos || t >= params.total,
        cuenta: () => todos || t >= params.total + MARGEN.cuenta,
      }[prueba]?.() ?? (todos || t >= bueno + MARGEN[prueba])
      if (!acabada) return
      d.fin = ahora()
      if (suelta) {
        for (const j of jugadores) d.hecho[j.id] ??= 'mal'
        if (t >= params.total) {
          sonar('explosion')
          vibrar(200)
        }
      }
    } else if (ahora() - d.fin >= PAUSA) {
      d.enviado = true
      enviar({ tipo: 'medido', ronda, toques: d.toques })
    }
  })

  // La señal suena una vez, cuando aparece.
  const senal = prueba === 'semaforo' && t >= params.espera
  useEffect(() => { if (senal) sonar('tic') }, [senal])

  function apoyar(id, evento) {
    evento.preventDefault()
    if (d.fin !== null || d.hecho[id]) return
    if (suelta) {
      if (d.inicio === null && !(id in d.dedos)) {
        d.dedos[id] = evento.pointerId
        // Con ratón hace falta para que llegue el «soltar» aunque el puntero se haya movido; con el dedo ya pasa solo.
        try { evento.currentTarget.setPointerCapture(evento.pointerId) } catch { /* sin captura */ }
        sonar('toque')
      }
      return
    }
    // La marca de tiempo del toque (en las pruebas automáticas, la del reloj que se adelanta).
    const marca = globalThis.__pruebas ? ahora() : evento.timeStamp
    let cuando = marca - d.inicio
    if (prueba === 'machaca') {
      if (cuando > params.total) return
      d.toques[id].push(cuando)
      sonar('toque')
      return
    }
    // Quien toca antes de que la señal esté pintada se ha adelantado.
    if (bueno !== null && d.visto < bueno) cuando = Math.min(cuando, bueno - 1)
    d.toques[id].push(cuando)
    const antes = bueno !== null && cuando < bueno
    d.hecho[id] = antes ? 'mal' : 'bien'
    sonar(antes ? 'fallo' : 'toque')
    vibrar(40)
  }

  function soltar(id, evento) {
    if (!suelta || d.dedos[id] !== evento.pointerId || d.hecho[id] || d.fin !== null) return
    if (d.inicio === null) {
      delete d.dedos[id]
      return
    }
    const cuando = ahora() - d.inicio
    if (cuando < params.total) {
      d.toques[id].push(cuando)
      d.hecho[id] = 'bien'
      sonar('toque')
    } else d.hecho[id] = 'mal'
  }

  return html`
    <${Arena} jugadores=${jugadores} puntos=${vista.puntos} fase="juego" zona=${(j) => ({
      estado: d.hecho[j.id] ?? (j.id in d.dedos ? 'apoyado' : 'libre'),
      onPointerDown: (e) => apoyar(j.id, e),
      onPointerUp: (e) => soltar(j.id, e),
      onPointerCancel: (e) => soltar(j.id, e),
      contenido: html`<${Senal} prueba=${prueba} params=${params} t=${t} empezada=${d.inicio !== null} acabada=${d.fin !== null}
        hecho=${d.hecho[j.id]} apoyado=${j.id in d.dedos} toques=${d.toques[j.id].length} id=${j.id} />`,
    })} />`
}

/** Lo que se ve dentro de una zona mientras se juega. */
function Senal({ prueba, params, t, empezada, acabada, hecho, apoyado, toques, id }) {
  const marca = (dibujo, texto) => html`
    <span class="dd-marca" aria-hidden="true">${dibujo}</span><span class="dd-que">${texto}</span>`

  if (prueba === 'machaca') {
    const queda = Math.max(0, 1 - t / params.total)
    return html`
      <strong class="dd-numero" data-prueba="cuantos">${toques}</strong>
      <span class="dd-que">${queda > 0 ? '👆 ¡Toca, toca!' : '✋ ¡Tiempo!'}</span>
      <span class="dd-mecha"><i style=${{ width: `${queda * 100}%` }} /></span>`
  }

  if (prueba === 'suelta') {
    const nivel = empezada ? nivelDeBarra(params.curva, t) : 0
    const texto = hecho === 'bien' ? '✔ ¡Fuera dedo!'
      : hecho === 'mal' ? (empezada && t >= params.total ? '💥 ¡Rebosó!' : '✖ Sin dedo')
      : !empezada ? (apoyado ? '✔ ¡No lo levantes!' : '👇 Pon el dedo') : '¡Aguanta!'
    return html`
      ${hecho !== 'bien' && html`<span class="dd-barra"><i style=${{ height: `${nivel * 100}%` }} /></span>`}
      ${hecho === 'bien' && html`<span class="dd-marca" aria-hidden="true">✋</span>`}
      <span class="dd-que">${texto}</span>`
  }

  if (prueba === 'cuenta') {
    if (hecho) return marca('✋', '¡Ya!')
    const falta = (params.total - t) / 1000
    return t < params.oculto
      ? html`<strong class="dd-numero">${falta.toFixed(1).replace('.', ',')}</strong>`
      : marca('🙈', 'Toca en el cero')
  }

  if (hecho === 'mal') return marca('✖', '¡Antes de tiempo!')
  if (hecho === 'bien') return marca('✔', '¡Ya!')

  if (prueba === 'semaforo') {
    const verde = t >= params.espera
    return html`
      <span class=${clases('dd-luz', verde && 'dd-verde')} data-prueba=${verde ? 'verde' : 'rojo'}>${verde ? '👆' : '✋'}</span>
      <span class="dd-que">${verde ? '¡Ya!' : 'Espera…'}</span>`
  }

  // En las dos que quedan, `secuencia[i]` se ve desde `inicios[i]`.
  const i = params.inicios.findLastIndex((desde) => desde <= t)
  if (acabada || i < 0) return marca('👀', 'Atención…')

  if (prueba === 'intruso') {
    return html`
      <span class="dd-emoji" key=${i}>${params.secuencia[i]}</span>
      <span class="dd-que">Toca ${GRUPOS[params.grupo].uno}</span>`
  }

  const { dibujos, texto, resultado } = params.zonas[id][i]
  return html`
    <span class="dd-frase" key=${i}>
      ${dibujos ? html`<span class="dd-dibujos">${dibujos}</span>` : html`<span>${texto}</span>`}
      <strong>= ${resultado}</strong>
    </span>`
}

// ───────────────────────── Resultado ─────────────────────────

const segundos = (ms) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`
const factor = (x) => `×${String(x).replace('.', ',')}`

function dato(prueba, fila) {
  if (fila.estado === 'antes') return 'Antes de tiempo'
  if (fila.estado === 'rebosa') return 'Se le ha rebosado'
  if (prueba === 'machaca') return `${fila.dato} ${fila.dato === 1 ? 'toque' : 'toques'}`
  if (fila.estado === 'sin') return 'No ha tocado'
  if (prueba === 'cuenta') return `A ${segundos(fila.dato)} del cero`
  if (prueba === 'suelta') return `A ${segundos(fila.dato)} de rebosar`
  return segundos(fila.dato)
}

function ventaja(clase, fila) {
  if (fila.ventaja === null) return ''
  if (clase === 'reaccion') return `ventaja −${segundos(fila.ventaja)}`
  return `${clase === 'toques' ? 'ventaja' : 'error'} ${factor(fila.ventaja)}`
}

function Resultado({ vista, jugadores, enviar }) {
  const { resultado, puntos, ronda, rondas } = vista
  const { prueba, clase, filas, ganadores } = resultado
  const jugador = (id) => jugadores.find((j) => j.id === id)
  const nombres = ganadores.map((id) => jugador(id).nombre)
  // Quien venía tocando sin parar no se salta el resultado sin querer.
  const [listo, setListo] = useState(false)
  useEffect(() => {
    sonar(ganadores.length ? 'acierto' : 'fallo')
    const espera = setTimeout(setListo, 1000, true)
    return () => clearTimeout(espera)
  }, [])
  return html`
    <${Cuerpo} key="resultado">
      <p class="centro"><${Ficha}>Ronda ${ronda} de ${rondas} · ${PRUEBAS[prueba].nombre}<//></p>
      <div class="dd-ganador entra" data-prueba="ganador">
        <span class="dd-caras">${ganadores.map((id) => html`<${Avatar} key=${id} jugador=${jugador(id)} tamano="l" />`)}</span>
        <h2>${!nombres.length ? 'Esta vez no gana nadie' : `¡Gana${nombres.length > 1 ? 'n' : ''} ${enumerar(nombres)}!`}</h2>
      </div>
      <ol class="dd-filas" data-prueba="filas">
        ${filas.map((f) => html`
          <li key=${f.id} data-nombre=${jugador(f.id).nombre} data-puntos=${f.puntos}>
            <${Avatar} jugador=${jugador(f.id)} tamano="s" />
            <span class="dd-fila-texto">
              <b>${jugador(f.id).nombre}</b>
              <span>${dato(prueba, f)}${f.ventaja !== null && html` <small>${ventaja(clase, f)}</small>`}</span>
            </span>
            <strong>${f.puntos ? `+${f.puntos}` : '–'}</strong>
          </li>`)}
      </ol>
      <${ListaJugadores} jugadores=${jugadores} puntos=${puntos} />
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!listo} alTocar=${() => enviar({ tipo: 'siguiente' })} prueba="siguiente">
        ${ronda >= rondas ? 'Ver la clasificación' : 'Siguiente prueba'}
      <//>
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`
    <${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${5} max=${12} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />
    <${Interruptor} etiqueta="Ventaja por edad" ayuda="Ayuda a peques y niños al ordenar los resultados" valor=${opciones.ventaja}
      alCambiar=${(v) => cambiar({ ventaja: v })} prueba="ventaja" />`
}
