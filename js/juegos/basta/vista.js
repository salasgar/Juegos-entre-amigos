import { sonar } from '../../nucleo/sonido.js'
import { empiezaPor } from '../../nucleo/texto.js'
import { vibrar } from '../../nucleo/vibracion.js'
import {
  Avatar, Boton, BotonVoz, CampoTexto, clases, Contador, Cronometro, Cuerpo, Ficha, html, ListaJugadores, Marcador, Pie,
  useEffect, useLectura, useRef, useRestante, useState,
} from '../../ui/componentes.js'
import { BONO, CATEGORIAS, LARGO, puedeBasta } from './motor.js'

export function Vista(props) {
  const { vista, yo } = props
  const Fase = {
    escribir: Escribir, revision: Revision, resumen: Resumen,
    presentar: Presentar, lectura: Turno, turno: Turno, fallo: Fallo,
  }[vista.fase]
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  // Una `key` por ronda (o turno) para que no quede nada de la anterior.
  return Fase && html`<${Fase} key=${`${vista.ronda}-${vista.turno}-${yo?.id}`} ...${props} jugador=${jugador} />`
}

const Letra = ({ letra, grande }) =>
  html`<span class=${clases('bs-letra', grande && 'bs-letra-grande')} role="img" aria-label=${`Letra ${letra}`} data-prueba="letra">${letra}</span>`

// ───────────────────────── Sala ─────────────────────────

/** Lo que tapa el teclado por abajo, para subir el botón por encima. */
function useTeclado() {
  const [alto, setAlto] = useState(0)
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const medir = () => {
      const tapado = v.scale > 1.01 ? 0 : Math.round(window.innerHeight - v.height - v.offsetTop)
      setAlto(tapado > 80 ? tapado : 0)
    }
    medir()
    v.addEventListener('resize', medir)
    v.addEventListener('scroll', medir)
    return () => {
      v.removeEventListener('resize', medir)
      v.removeEventListener('scroll', medir)
    }
  }, [])
  return alto
}

function Escribir({ vista, yo, jugador, enviar, reloj, esAnfitrion }) {
  const { letra, categorias, obligatorias, fin, total, basta } = vista
  const [textos, setTextos] = useState(vista.mias)
  const pendientes = useRef({}) // { i: temporizador } de lo que aún no se ha mandado
  const teclado = useTeclado()
  const cortada = basta === yo.id
  const listo = puedeBasta(textos, letra, obligatorias)
  const faltan = textos.slice(0, obligatorias).filter((t) => !empiezaPor(t, letra)).length

  const mandar = (i, texto) => {
    clearTimeout(pendientes.current[i])
    delete pendientes.current[i]
    enviar({ tipo: 'escribir', i, texto })
  }
  const actuales = useRef(textos)
  actuales.current = textos
  const vaciar = () => Object.keys(pendientes.current).forEach((i) => mandar(Number(i), actuales.current[i]))
  const escribir = (i, texto) => {
    setTextos((antes) => antes.map((x, k) => (k === i ? texto : x)))
    clearTimeout(pendientes.current[i])
    // Al final del tiempo no se puede esperar a que deje de escribir.
    if (fin - reloj() < 2000) return mandar(i, texto)
    pendientes.current[i] = setTimeout(() => mandar(i, texto), 400)
  }
  // Justo antes de que se acabe el tiempo se manda lo que quede.
  useEffect(() => {
    const id = setTimeout(vaciar, Math.max(0, fin - reloj() - 1200))
    return () => clearTimeout(id)
  }, [fin])
  useEffect(() => () => Object.values(pendientes.current).forEach(clearTimeout), [])
  useEffect(() => {
    if (!basta) return
    sonar('bocina')
    vibrar([200, 80, 200])
  }, [basta])

  const siguiente = (i) => {
    const campo = document.querySelector(`[data-prueba="campo-${i + 1}"]`)
    if (campo) campo.focus()
    else document.activeElement?.blur()
  }
  const decirBasta = () => {
    Object.values(pendientes.current).forEach(clearTimeout)
    pendientes.current = {}
    enviar({ tipo: 'basta', respuestas: textos })
  }

  const cabecera = html`
    <div class="bs-arriba">
      <${Letra} letra=${letra} />
      <div class="bs-arriba-texto">
        <${Ficha}>Ronda ${vista.ronda} de ${vista.rondas}<//>
        ${basta
          ? html`<strong class="bs-corte" data-prueba="corte" role="alert">${cortada ? '¡Has dicho «¡Basta!»!' : `✋ ¡${jugador(basta).nombre} ha dicho «¡Basta!»!`}</strong>`
          : html`<span>Empiezan por <b>${letra}</b></span>`}
      </div>
      <${Cronometro} key=${fin} fin=${fin} total=${total} reloj=${reloj} tamano="s" />
    </div>`
  const forzar = esAnfitrion && html`
    <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la ronda ya<//>`

  if (cortada) {
    return html`
      <${Cuerpo} centrado key="cortada">
        ${cabecera}
        <p class="suave">Los demás tienen 10 segundos para acabar.</p>
      <//>
      ${forzar && html`<${Pie}>${forzar}<//>`}`
  }
  return html`
    <${Cuerpo} clase="bs-escribir" key="escribir">
      ${cabecera}
      ${esAnfitrion && vista.cambio && html`<${Cambios} hasta=${vista.cambio} reloj=${reloj} enviar=${enviar} plural />`}
      <div class="pila" onFocusOut=${vaciar}>
        ${categorias.map((c, i) => html`
          ${i === obligatorias && html`<p class="bs-extra">Si te da tiempo, para sumar más:</p>`}
          <div key=${i} class="bs-campo">
            <${CampoTexto} etiqueta=${`${c.e} ${c.t}`} valor=${textos[i]} alCambiar=${(t) => escribir(i, t)} maximo=${LARGO}
              alAceptar=${() => siguiente(i)} prueba=${`campo-${i}`} />
            ${textos[i].trim() && !empiezaPor(textos[i], letra) && html`<small class="bs-mal">Tiene que empezar por ${letra}</small>`}
          </div>`)}
      </div>
    <//>
    <div class="bs-pie" style=${{ marginBottom: `${teclado}px` }}>
      <${Pie}>
        <${Boton} icono="✋" desactivado=${!listo || Boolean(basta)} alTocar=${decirBasta} prueba="basta" clase="bs-boton-basta">
          ${basta ? '¡Termina ya!' : listo ? '¡Basta!' : faltan === 1 ? 'Te falta 1' : `Te faltan ${faltan}`}
        <//>
        ${!teclado && forzar}
      <//>
    </div>`
}

/** Los dos cambios de quien dirige: desaparecen cuando alguien contesta o pasan unos segundos. */
function Cambios({ hasta, reloj, enviar, plural }) {
  const falta = useRestante(hasta, reloj)
  if (falta <= 0) return null
  return html`
    <div class="bs-cambios" data-prueba="cambios">
      <${Boton} tipo="suave" icono="🔤" alTocar=${() => enviar({ tipo: 'cambiar', que: 'letra' })} prueba="otra-letra">Otra letra<//>
      <${Boton} tipo="suave" icono="🔀" alTocar=${() => enviar({ tipo: 'cambiar', que: 'categorias' })} prueba="otras-categorias">${plural ? 'Otras categorías' : 'Otra categoría'}<//>
    </div>`
}

const ETIQUETAS = { unica: 'Única', repetida: 'Repetida', letra: 'No empieza bien', vacia: 'Sin respuesta' }

function Revision({ vista, yo, jugadores, jugador, enviar, esAnfitrion }) {
  const { cat, categorias, lista, letra } = vista
  const c = categorias[cat]
  const necesarias = Math.floor((jugadores.length - 1) / 2) + 1
  return html`
    <${Cuerpo} key=${`revision-${cat}`}>
      <div class="bs-arriba">
        <${Letra} letra=${letra} />
        <div class="bs-arriba-texto">
          <${Ficha}>Categoría ${cat + 1} de ${CATEGORIAS}<//>
          <strong data-prueba="categoria">${c.e} ${c.t}</strong>
        </div>
      </div>
      <p class="suave centro bs-ayuda">¿Alguna no vale? Tócala para protestar.</p>
      <ul class="bs-lista">
        ${lista.map((r) => {
          const autor = jugador(r.id)
          const vale = r.estado === 'unica' || r.estado === 'repetida'
          const protestable = vale && r.id !== yo.id
          const mia = r.protestas.includes(yo.id)
          return html`
            <li key=${r.id}>
              <button type="button" class=${clases('bs-fila', !r.puntos && 'bs-cero', mia && 'bs-protestada')} disabled=${!protestable}
                aria-pressed=${mia ? 'true' : 'false'} data-nombre=${autor.nombre} data-puntos=${r.puntos}
                onClick=${() => { sonar('toque'); enviar({ tipo: 'protestar', id: r.id, cat }) }}>
                <${Avatar} jugador=${autor} tamano="s" />
                <span class="bs-medio">
                  <small>${autor.nombre}${r.id === yo.id ? ' (tú)' : ''} · ${r.anulada ? 'Anulada' : ETIQUETAS[r.estado]}</small>
                  <strong>${r.texto || '—'}</strong>
                  ${vale && r.protestas.length > 0 && html`<small class="bs-contra">✋ Protestas: ${r.protestas.length} de ${necesarias}</small>`}
                </span>
                <b>${r.puntos ? `+${r.puntos}` : '0'}</b>
              </button>
            </li>`
        })}
      </ul>
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir', cat })} prueba="seguir">
            ${cat < CATEGORIAS - 1 ? 'Siguiente categoría' : 'Ver los puntos'}
          <//>`
        : html`<p class="centro suave">Quien dirige la partida pasa de categoría.</p>`}
    <//>`
}

function Resumen({ vista, yo, jugadores, jugador, enviar, esAnfitrion }) {
  const { ganados, bono, ronda, rondas, puntos } = vista
  useEffect(() => { sonar('acierto') }, [])
  return html`
    <${Cuerpo} key="resumen">
      <h2 class="centro">Ronda ${ronda} de ${rondas}</h2>
      ${bono && html`<p class="centro bs-bono" data-prueba="bono">✋ ${jugador(bono).nombre} suma ${BONO} puntos más por su «¡Basta!»</p>`}
      <h3 class="centro">En esta ronda</h3>
      <${ListaJugadores} jugadores=${jugadores} puntos=${ganados} />
      <h3 class="centro">Clasificación</h3>
      <${Marcador} jugadores=${jugadores} puntuaciones=${puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir', ronda })} prueba="siguiente">${ronda < rondas ? 'Siguiente ronda' : 'Ver quién gana'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa a la siguiente ronda.</p>`}
    <//>`
}

// ───────────────────────── Mesa ─────────────────────────

const Fallos = ({ vista }) => html`<${Ficha} icono="❌">Fallos: ${vista.fallos} de ${vista.maximo}<//>`

const Categoria = ({ categoria }) => html`
  <div class="bs-categoria">
    <span class="bs-emoji" aria-hidden="true">${categoria.e}</span>
    <strong data-prueba="categoria">${categoria.t}</strong>
    <${BotonVoz} texto=${categoria.t} />
  </div>`

function Presentar({ vista, jugador, enviar }) {
  const quien = jugador(vista.quien)
  return html`
    <${Cuerpo} centrado key="presentar">
      <${Fallos} vista=${vista} />
      <${Letra} letra=${vista.letra} grande />
      <${Categoria} categoria=${vista.categoria} />
      <${Avatar} jugador=${quien} tamano="l" />
      <p class="bs-empieza">Empieza <b>${quien.nombre}</b></p>
      <div class="bs-cambios">
        <${Boton} tipo="suave" icono="🔤" alTocar=${() => enviar({ tipo: 'cambiar', que: 'letra' })} prueba="otra-letra">Otra letra<//>
        <${Boton} tipo="suave" icono="🔀" alTocar=${() => enviar({ tipo: 'cambiar', que: 'categorias' })} prueba="otras-categorias">Otra categoría<//>
      </div>
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'comenzar' })} prueba="comenzar">¡Ya!<//>
    <//>`
}

/** Sirve para la lectura (a los peques) y para el turno en marcha. */
function Turno({ vista, jugador, enviar, reloj }) {
  const { fase, letra, categoria, turno } = vista
  const quien = jugador(vista.quien)
  const peque = quien.nivel === 1
  useLectura(`${categoria.t}. ${quien.nombre}, di una.`, { activa: fase === 'lectura', alAcabar: () => enviar({ tipo: 'leido', turno }) })
  return html`
    <${Cuerpo} centrado clase="bs-turno" key=${fase}>
      <${Fallos} vista=${vista} />
      <div class="bs-quien">
        <${Avatar} jugador=${quien} tamano="l" />
        <strong data-prueba="quien">${quien.nombre}</strong>
      </div>
      <${Categoria} categoria=${categoria} />
      ${peque
        ? html`<p class="bs-cualquiera">Con cualquier letra 🌟</p>`
        : html`<p class="bs-que">que empiece por <${Letra} letra=${letra} /></p>`}
      ${fase === 'turno' && html`<${Cronometro} key=${turno} fin=${vista.fin} total=${vista.total} reloj=${reloj} tamano="m" />`}
    <//>
    <${Pie}>
      ${fase === 'lectura'
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'leido', turno })} prueba="leido">Ya está leído<//>`
        : html`
          <${Boton} tipo="si" grande icono="✔" alTocar=${() => enviar({ tipo: 'dicho', turno })} prueba="dicho">Dicho<//>
          <${Boton} tipo="no" icono="✖" alTocar=${() => enviar({ tipo: 'novale', turno })} prueba="novale">No vale<//>`}
    <//>`
}

function Fallo({ vista, jugadores, jugador, enviar }) {
  const quien = jugador(vista.quien)
  const ultimo = vista.fallos >= vista.maximo
  useEffect(() => {
    sonar('fallo')
    vibrar(300)
  }, [])
  return html`
    <${Cuerpo} centrado key="fallo">
      <${Fallos} vista=${vista} />
      <${Avatar} jugador=${quien} tamano="l" />
      <h2 data-prueba="motivo">${vista.motivo === 'tiempo' ? `¡Tiempo, ${quien.nombre}!` : `¡Esa no vale, ${quien.nombre}!`}</h2>
      <p class="suave">${ultimo ? 'Se acabó la partida.' : 'Ahora, otra letra y otra categoría.'}</p>
      <${ListaJugadores} jugadores=${jugadores} puntos=${vista.puntos} />
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'seguir', turno: vista.turno })} prueba="siguiente">${ultimo ? 'Ver quién gana' : 'Seguir'}<//>
    <//>`
}

export function Opciones({ opciones, cambiar, modo }) {
  return modo === 'sala'
    ? html`<${Contador} etiqueta="Rondas" valor=${opciones.rondas} min=${3} max=${8} alCambiar=${(rondas) => cambiar({ rondas })} prueba="rondas" />`
    : html`<${Contador} etiqueta="Fallos para acabar" ayuda="Sumando los de todos" valor=${opciones.fallos} min=${6} max=${15}
        alCambiar=${(fallos) => cambiar({ fallos })} prueba="fallos" />`
}
