import { sonar } from '../../nucleo/sonido.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, clases, Contador, Cronometro, Cuerpo, FichaNivel, html, Marcador, Pie, Tarjeta, useEffect, useState,
} from '../../ui/componentes.js'
import { Espera } from '../../ui/espera.js'
import { evaluar, operar, OPERACIONES, POR_NIVEL, SIGNOS } from './motor.js'

const NOMBRES_OP = { '+': 'Sumar', '-': 'Restar', '*': 'Multiplicar', '/': 'Dividir' }
// Los puntos de un dado, en una rejilla de 3×3.
const DADO = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8] }

export function Vista(props) {
  const { vista, yo, jugadores } = props
  const jugador = (id) => jugadores.find((j) => j.id === id)
  if (vista.fase === 'soluciones' || vista.fase === 'fin') return html`<${Soluciones} key=${`sol-${vista.ronda}`} ...${props} jugador=${jugador} />`
  if (vista.fase === 'preparar') return html`<${Preparar} key=${`preparar-${vista.ronda}-${vista.turno}`} ...${props} jugador=${jugador} />`
  if (vista.entrega) return html`<${Entregado} ...${props} />`
  return html`<${Reto} key=${`reto-${vista.ronda}-${yo.id}`} ...${props} />`
}

const Ronda = ({ vista }) => html`<p class="cf-ronda suave">Ronda ${vista.ronda} de ${vista.rondas}</p>`

const fraseResultado = (valor, objetivo) => valor === objetivo ? `¡Clavado! ${valor}` : `${valor} (a ${Math.abs(valor - objetivo)} de ${objetivo})`

/** En un solo móvil: antes de cada turno, para que el tiempo no corra hasta que lo tenga quien juega. */
function Preparar({ vista, jugadores, jugador, enviar }) {
  const quien = jugador(vista.turno)
  const { anterior } = vista
  useEffect(() => {
    if (anterior) sonar(anterior.valor === anterior.objetivo ? 'acierto' : 'toque')
  }, [])
  return html`
    <${Cuerpo} centrado key="preparar">
      <${Ronda} vista=${vista} />
      ${anterior && html`
        <${Tarjeta} clase="cf-anterior">
          <${Avatar} jugador=${jugador(anterior.id)} tamano="s" />
          <span data-prueba="anterior">${jugador(anterior.id).nombre}: <b>${fraseResultado(anterior.valor, anterior.objetivo)}</b></span>
        <//>`}
      <${Avatar} jugador=${quien} tamano="xl" />
      <h2 class="cf-turno">Te toca, ${quien.nombre}</h2>
      <${FichaNivel} nivel=${quien.nivel} />
      <p class="suave">Coge el móvil. Los demás miran sin soplar.</p>
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'comenzar' })} prueba="comenzar">¡Ya!<//>
    <//>`
}

const Puntos = ({ n }) => html`
  <span class="cf-dado" aria-hidden="true">
    ${Array.from({ length: 9 }, (_, i) => html`<i class=${DADO[n].includes(i) ? 'cf-punto' : ''}></i>`)}
  </span>`

/** El número al que hay que llegar, el tiempo y lo más cerca que se ha estado. */
function Cabeza({ reto, mejor, fin, total, reloj }) {
  const peque = reto.nivel === 1
  return html`
    <div class="cf-cabeza">
      <${Cronometro} fin=${fin} total=${total} reloj=${reloj} tamano="s" />
      <div class="cf-objetivo">
        <span>Llega a</span>
        <strong data-prueba="objetivo">${reto.objetivo}</strong>
        ${peque && html`<span class="cf-bolas" aria-hidden="true">${Array.from({ length: reto.objetivo }, () => html`<i></i>`)}</span>`}
      </div>
      <div class="cf-mejor"><span>Lo más cerca</span><strong data-prueba="mejor">${mejor}</strong></div>
    </div>`
}

/** El tablero de quien juega. Las cuentas se ven al momento y se mandan al motor, que las comprueba y las guarda. */
function Reto({ vista, yo, enviar, modo, reloj }) {
  const { reto } = vista
  const peque = reto.nivel === 1
  const n = reto.fichas.length
  const [pasos, setPasos] = useState(vista.pasos)
  // Solo suman: las fichas tocadas, en orden.
  const [juntas, setJuntas] = useState(() => vista.pasos.flatMap((p) => [p.a, p.b]).filter((i) => i < n))
  const [elegida, setElegida] = useState(null)
  const [op, setOp] = useState(null)
  const [error, setError] = useState('')

  const tablero = evaluar(reto.fichas, pasos) ?? { fichas: [], hechos: [] }
  const suma = juntas.reduce((s, i) => s + reto.fichas[i], 0)
  const mejor = [...(peque ? [suma] : []), ...tablero.hechos.map((h) => h.valor)]
    .filter((v) => v > 0)
    .reduce((m, v) => (Math.abs(v - reto.objetivo) < Math.abs(m - reto.objetivo) ? v : m), vista.mejor)

  const mandar = (nuevos) => {
    setPasos(nuevos)
    setError('')
    enviar({ tipo: 'avanzar', pasos: nuevos })
  }

  const juntar = (nuevas) => {
    setJuntas(nuevas)
    mandar(nuevas.slice(1).map((b, k) => ({ a: k ? n + k - 1 : nuevas[0], op: '+', b })))
  }

  function tocarFicha(id) {
    sonar('toque')
    setError('')
    if (peque) return juntar(juntas.includes(id) ? juntas.filter((x) => x !== id) : [...juntas, id])
    if (elegida === null || (!op && elegida !== id)) return setElegida(id)
    if (elegida === id) return setElegida(null), setOp(null)
    const valorDe = (x) => tablero.fichas.find((f) => f.id === x).valor
    if (operar(valorDe(elegida), op, valorDe(id)) === null) {
      sonar('fallo')
      vibrar(80)
      return setError(op === '/' ? 'Esa división no da un número exacto' : 'Esa resta no se puede: tiene que quedar algo')
    }
    mandar([...pasos, { a: elegida, op, b: id }])
    setElegida(null)
    setOp(null)
  }

  function deshacer() {
    setElegida(null)
    setOp(null)
    if (peque) return juntar(juntas.slice(0, -1))
    mandar(pasos.slice(0, -1))
  }

  function deNuevo() {
    setElegida(null)
    setOp(null)
    if (peque) return juntar([])
    mandar([])
  }

  const nadaHecho = peque ? !juntas.length : !pasos.length && elegida === null
  const fichas = peque ? reto.fichas.map((valor, id) => ({ id, valor })) : tablero.fichas
  const operaciones = OPERACIONES.filter((o) => POR_NIVEL[reto.nivel].operaciones.includes(o))

  return html`
    <${Cuerpo} key="reto">
      ${modo === 'mesa' && html`
        <p class="cf-quien"><${Avatar} jugador=${yo} tamano="s" /><b>${yo.nombre}</b></p>`}
      <${Cabeza} reto=${reto} mejor=${mejor} fin=${vista.fin} total=${vista.total} reloj=${reloj} />
      ${peque && html`<div class="centro"><${BotonVoz} texto=${`Llega a ${reto.objetivo}. Toca los números para juntarlos.`} /></div>`}
      <div class=${clases('cf-fichas', peque && 'cf-peque')}>
        ${fichas.map(({ id, valor }) => {
          const marcada = peque ? juntas.includes(id) : elegida === id
          return html`
            <button type="button" key=${id} class=${clases('cf-ficha', marcada && 'cf-elegida', id >= n && 'cf-nueva')} aria-pressed=${marcada}
              data-prueba=${`ficha-${id}`} data-valor=${valor} onClick=${() => tocarFicha(id)}>
              <span>${valor}</span>
              ${peque && html`<${Puntos} n=${valor} />`}
            </button>`
        })}
      </div>
      ${peque
        ? html`<p class="cf-suma" data-prueba="suma">Llevas <strong>${suma}</strong></p>`
        : html`
          <div class="cf-ops">
            ${operaciones.map((o) => html`
              <button type="button" key=${o} class=${clases('cf-op', op === o && 'cf-elegida')} aria-label=${NOMBRES_OP[o]} aria-pressed=${op === o}
                disabled=${elegida === null} data-prueba=${`op-${o}`} onClick=${() => { setError(''); setOp(op === o ? null : o) }}>${SIGNOS[o]}</button>`)}
          </div>`}
      ${error && html`<p class="cf-error" role="alert" data-prueba="error">${error}</p>`}
      <div class="cf-volver">
        <${Boton} tipo="secundario" icono="↩" desactivado=${nadaHecho} alTocar=${deshacer} repetible prueba="deshacer">Deshacer<//>
        <${Boton} tipo="secundario" icono="↺" desactivado=${nadaHecho} alTocar=${deNuevo} prueba="de-nuevo">De nuevo<//>
      </div>
      ${!peque && tablero.hechos.length > 0 && html`
        <ul class="cf-cuentas">
          ${tablero.hechos.map((h) => html`<li key=${h.id}>${h.x} ${SIGNOS[h.op]} ${h.y} = <b>${h.valor}</b></li>`)}
        </ul>`}
    <//>
    <${Pie}>
      <${Boton} grande icono="✋" alTocar=${() => enviar({ tipo: 'plantarse' })} prueba="plantarse">Me planto con ${mejor}<//>
    <//>`
}

/** En sala, quien ya ha entregado espera a los demás. */
function Entregado({ vista, jugadores, enviar, esAnfitrion }) {
  const { valor, objetivo } = vista.entrega
  useEffect(() => {
    sonar(valor === objetivo ? 'acierto' : 'toque')
    vibrar(120)
  }, [])
  return html`
    <${Espera} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion} alForzar=${() => enviar({ tipo: 'forzar' })}>
      <${Ronda} vista=${vista} />
      <p class="cf-tuyo" data-prueba="tuyo">${fraseResultado(valor, objetivo)}</p>
    <//>`
}

const Cuentas = ({ lineas }) => html`<ul class="cf-cuentas">${lineas.map((l, i) => html`<li key=${i}>${l}</li>`)}</ul>`

function Soluciones({ vista, yo, jugadores, jugador, enviar, esAnfitrion }) {
  useEffect(() => { sonar('fanfarria') }, [])
  return html`
    <${Cuerpo} key="soluciones">
      <${Ronda} vista=${vista} />
      <h2 class="centro">Soluciones</h2>
      ${vista.resultados.map((r) => html`
        <${Tarjeta} key=${r.id} clase=${clases('cf-resultado', r.valor === r.objetivo && 'cf-exacto')}>
          <div class="cf-fila">
            <${Avatar} jugador=${jugador(r.id)} tamano="s" />
            <b class="cf-nombre">${jugador(r.id).nombre}</b>
            <b class="cf-gana" data-prueba=${`gana-${r.id}`}>+${r.base + r.extra}</b>
          </div>
          <p class="cf-reto suave">Llegar a <b>${r.objetivo}</b> con ${r.fichas.join(' · ')}</p>
          <p data-prueba=${`consigue-${r.id}`}><b>${fraseResultado(r.valor, r.objetivo)}</b>${r.extra ? ` · +${r.extra} por rapidez` : ''}</p>
          ${r.suyas.length > 0 && html`<${Cuentas} lineas=${r.suyas} />`}
          <div class="cf-solucion"><span class="suave">Una solución</span><${Cuentas} lineas=${r.solucion} /></div>
        <//>`)}
      <h2>Clasificación</h2>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">${vista.ronda < vista.rondas ? 'Siguiente ronda' : 'Ver la clasificación'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente ronda.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`<${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${3} max=${10} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`
}
