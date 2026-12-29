// Los componentes de la interfaz. Todo lo que necesita la vista de un juego se importa de aquí, también `html` y los
// hooks. El catálogo, con un ejemplo de cada uno, está en GUIA-JUEGO.md.
import {
  Component, createContext, h, html, render, useCallback, useContext, useEffect, useErrorBoundary, useLayoutEffect,
  useMemo, useReducer, useRef, useState,
} from '../../vendor/preact-htm.js'
import { suscribir } from '../nucleo/almacen.js'
import { clasificar } from '../nucleo/clasificacion.js'
import { colorTexto } from '../nucleo/jugadores.js'
import { infoNivel } from '../nucleo/niveles.js'
import { sonar } from '../nucleo/sonido.js'
import { segundosRestantes } from '../nucleo/temporizador.js'
import { plural } from '../nucleo/texto.js'
import { callar, decir } from '../nucleo/voz.js'

export {
  Component, createContext, h, html, render, useCallback, useContext, useEffect, useErrorBoundary, useLayoutEffect,
  useMemo, useReducer, useRef, useState,
}

export const clases = (...lista) => lista.filter(Boolean).join(' ')

// ───────────────────────── Hooks ─────────────────────────

/** Repinta cuando cambia `clave` en el almacén; devuelve lo que diga `lector`. */
export function useAlmacen(clave, lector) {
  const [, repintar] = useReducer((n) => n + 1, 0)
  useEffect(() => suscribir(clave, repintar), [clave])
  return lector()
}

/** Milisegundos que faltan para `fin` (0 si ya ha pasado), repintando 10 veces por segundo. Solo para dibujar. */
export function useRestante(fin, reloj = Date.now) {
  const [, repintar] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    if (fin == null) return
    const id = setInterval(repintar, 100)
    return () => clearInterval(id)
  }, [fin])
  return fin == null ? 0 : Math.max(0, fin - reloj())
}

/**
 * Lee `texto` en voz alta en cuanto `activa` sea cierta y llama a `alAcabar` al terminar la lectura (o al cabo del
 * tiempo que costaría leerlo, si no hay voz). Si el texto cambia o la vista desaparece, se calla y no llama.
 */
export function useLectura(texto, { activa = true, alAcabar } = {}) {
  const avisar = useRef(alAcabar)
  avisar.current = alAcabar
  useEffect(() => {
    if (!activa || !texto) return
    let vigente = true
    decir(texto).then((entera) => { if (vigente && entera) avisar.current?.() })
    return () => {
      vigente = false
      callar()
    }
  }, [texto, activa])
}

// ───────────────────────── Estructura ─────────────────────────

/** La página: cabecera (salir, título, «?») y contenido. La pone la plataforma, no los juegos. */
export function Pantalla({ titulo, alSalir, iconoSalir = '‹', textoSalir = 'Volver', alAyuda, acento, completa, clase, children }) {
  return html`
    <div class=${clases('pantalla', completa && 'pantalla-completa', clase)} style=${estiloAcento(acento)}>
      ${completa
        ? html`<button class="salir-flotante" onClick=${alSalir} aria-label=${textoSalir} data-prueba="salir">✕</button>`
        : html`<header class="cabecera">
            ${alSalir
              ? html`<button class="boton-redondo" onClick=${alSalir} aria-label=${textoSalir} data-prueba="salir">${iconoSalir}</button>`
              : html`<span class="hueco-redondo" />`}
            <h1>${titulo}</h1>
            ${alAyuda
              ? html`<button class="boton-redondo" onClick=${alAyuda} aria-label="Cómo se juega" data-prueba="ayuda">?</button>`
              : html`<span class="hueco-redondo" />`}
          </header>`}
      <main class="contenido">${children}</main>
    </div>`
}

/** Pone un color de acento (y el del texto que va encima) a lo que haya dentro: `style=${estiloAcento('#FF5A5F')}` */
export const estiloAcento = (color) => (color ? { '--acento': color, '--sobre-acento': colorTexto(color) } : undefined)

/** Lo de en medio de la pantalla: ocupa lo que sobra y se desplaza si no cabe. `centrado` lo coloca en el medio. */
export const Cuerpo = ({ centrado, clase, children }) =>
  html`<div class=${clases('cuerpo', centrado && 'cuerpo-centrado', clase)}><div class="cuerpo-dentro">${children}</div></div>`

/** Los botones de abajo, siempre a la vista. Con `fila`, uno al lado del otro. */
export const Pie = ({ fila, children }) => html`<footer class=${clases('pie', fila && 'pie-fila')}>${children}</footer>`

export const Tarjeta = ({ clase, acento, children, ...resto }) =>
  html`<section class=${clases('tarjeta', clase)} style=${estiloAcento(acento)} ...${resto}>${children}</section>`

/** Texto muy grande, para leerlo de lejos: se encoge solo si es largo. */
export function TextoGrande({ children, clase }) {
  const largo = String(Array.isArray(children) ? children.join('') : children ?? '').length
  const talla = largo <= 14 ? 'xl' : largo <= 34 ? 'l' : largo <= 70 ? 'm' : 's'
  return html`<p class=${clases('texto-grande', `texto-grande-${talla}`, clase)}>${children}</p>`
}

// ───────────────────────── Botones y campos ─────────────────────────

let ultimoToque = 0

/**
 * tipo: 'principal' (acento), 'secundario', 'suave' (solo texto), 'si' (verde), 'no' (rojo).
 * Un segundo toque demasiado seguido no cuenta (al cambiar de pantalla caería en otro botón), salvo con `repetible`.
 */
export function Boton({ tipo = 'principal', grande, icono, alTocar, desactivado, repetible, prueba, etiqueta, clase, children }) {
  function tocar(evento) {
    const ahora = Date.now()
    if (!repetible && !globalThis.__pruebas && ahora - ultimoToque < 350 && ahora >= ultimoToque) return
    ultimoToque = ahora
    sonar('toque')
    alTocar?.(evento)
  }
  return html`
    <button type="button" class=${clases('boton', `boton-${tipo}`, grande && 'boton-grande', clase)} onClick=${tocar}
      disabled=${desactivado} aria-label=${etiqueta} data-prueba=${prueba}>
      ${icono && html`<span class="boton-icono" aria-hidden="true">${icono}</span>`}
      <span>${children}</span>
    </button>`
}

/** Botón redondo que lee un texto en voz alta. */
export const BotonVoz = ({ texto, prueba = 'oir' }) =>
  html`<button type="button" class="boton-redondo boton-voz" onClick=${() => decir(texto)} aria-label="Oírlo"
    data-prueba=${prueba}>🔊</button>`

export function CampoTexto({
  etiqueta, valor, alCambiar, alAceptar, marcador = '', maximo = 60, modo = 'text', mayusculas = 'sentences', varias, enfocar, prueba,
}) {
  const campo = useRef()
  useEffect(() => { if (enfocar) campo.current?.focus() }, [])
  const comunes = {
    ref: campo,
    class: 'campo',
    value: valor,
    placeholder: marcador,
    maxLength: maximo,
    inputMode: modo,
    autocapitalize: mayusculas,
    autocomplete: 'off',
    autocorrect: 'off',
    'data-prueba': prueba,
    onInput: (e) => alCambiar(e.currentTarget.value),
    onKeyDown: (e) => {
      if (e.key !== 'Enter' || e.isComposing || !alAceptar) return
      e.preventDefault()
      alAceptar()
    },
  }
  return html`
    <label class="campo-con-etiqueta">
      ${etiqueta && html`<span class="etiqueta">${etiqueta}</span>`}
      ${varias ? html`<textarea rows="3" ...${comunes} />` : html`<input type="text" enterkeyhint="done" ...${comunes} />`}
    </label>`
}

const Fila = ({ etiqueta, ayuda, enColumna, children }) => html`
  <div class=${clases('fila-opcion', enColumna && 'fila-opcion-columna')}>
    <div class="fila-opcion-texto"><span>${etiqueta}</span>${ayuda && html`<small>${ayuda}</small>`}</div>
    ${children}
  </div>`

/** Un número con − y +. */
export function Contador({ etiqueta, ayuda, valor, min = 0, max = 99, paso = 1, alCambiar, formato = String, prueba }) {
  const mover = (d) => alCambiar(Math.min(max, Math.max(min, valor + d)))
  return html`
    <${Fila} etiqueta=${etiqueta} ayuda=${ayuda}>
      <div class="contador" role="group" aria-label=${etiqueta} data-prueba=${prueba}>
        <button type="button" onClick=${() => mover(-paso)} disabled=${valor <= min} aria-label="Menos" data-prueba=${prueba && `${prueba}-menos`}>−</button>
        <output>${formato(valor)}</output>
        <button type="button" onClick=${() => mover(paso)} disabled=${valor >= max} aria-label="Más" data-prueba=${prueba && `${prueba}-mas`}>+</button>
      </div>
    <//>`
}

/** Encendido o apagado. */
export const Interruptor = ({ etiqueta, ayuda, valor, alCambiar, prueba }) => html`
  <${Fila} etiqueta=${etiqueta} ayuda=${ayuda}>
    <button type="button" class="interruptor" role="switch" aria-checked=${valor ? 'true' : 'false'} aria-label=${etiqueta}
      onClick=${() => alCambiar(!valor)} data-prueba=${prueba}><span /></button>
  <//>`

/** Elegir una de pocas opciones: `opciones` = [{ valor, texto }]. */
export const Segmentos = ({ etiqueta, ayuda, opciones, valor, alCambiar, prueba }) => html`
  <${Fila} etiqueta=${etiqueta} ayuda=${ayuda} enColumna>
    <div class="segmentos" role="radiogroup" aria-label=${etiqueta} data-prueba=${prueba}>
      ${opciones.map((o) => html`
        <button type="button" role="radio" key=${o.valor} aria-checked=${o.valor === valor ? 'true' : 'false'}
          onClick=${() => alCambiar(o.valor)} data-prueba=${prueba && `${prueba}-${o.valor}`}>${o.texto}</button>`)}
    </div>
  <//>`

// ───────────────────────── Jugadores ─────────────────────────

/** Su animal en un círculo de su color. `tamano`: 's' (32), 'm' (48), 'l' (72), 'xl' (120). `nombre` lo escribe debajo. */
export const Avatar = ({ jugador, tamano = 'm', nombre }) => html`
  <span class=${`avatar avatar-${tamano}`}>
    <span class="avatar-cara" style=${{ background: jugador.color }} aria-hidden=${nombre ? 'true' : undefined}
      role="img" aria-label=${jugador.nombre}>${jugador.emoji}</span>
    ${nombre && html`<span class="avatar-nombre">${jugador.nombre}</span>`}
  </span>`

/** Una etiqueta pequeña con icono. */
export const Ficha = ({ icono, color, children, clase }) => html`
  <span class=${clases('ficha', color && 'ficha-color', clase)} style=${estiloAcento(color)}>
    ${icono && html`<span aria-hidden="true">${icono}</span>`}${children}
  </span>`

export const FichaNivel = ({ nivel }) =>
  html`<${Ficha} icono=${infoNivel(nivel).icono} clase=${`ficha-nivel ficha-nivel-${nivel}`}>${infoNivel(nivel).nombre}<//>`

/** Todos los jugadores en fichas pequeñas, con sus puntos si se dan; `activo` (id) sale destacado. */
export const ListaJugadores = ({ jugadores, puntos, activo }) => html`
  <ul class="lista-jugadores">
    ${jugadores.map((j) => html`
      <li key=${j.id} class=${j.id === activo ? 'activo' : ''}>
        <${Avatar} jugador=${j} tamano="s" />
        <span class="lista-nombre">${j.nombre}</span>
        ${puntos && html`<b>${puntos[j.id] ?? 0}</b>`}
      </li>`)}
  </ul>`

/**
 * Rejilla de avatares para elegir o votar (sirve también para quien no lee).
 * `elegido`: un id, o una lista de ids si se pueden marcar varios. `desactivados`: ids que no se pueden tocar.
 */
export function SelectorJugador({ jugadores, elegido, alElegir, desactivados = [], prueba = 'jugador' }) {
  const marcados = [].concat(elegido ?? [])
  return html`
    <div class=${clases('selector-jugador', jugadores.length > 6 && 'selector-jugador-denso')} role="group">
      ${jugadores.map((j) => html`
        <button type="button" key=${j.id} aria-pressed=${marcados.includes(j.id) ? 'true' : 'false'}
          disabled=${desactivados.includes(j.id)} data-prueba=${`${prueba}-${j.id}`} data-nombre=${j.nombre}
          style=${{ '--color': j.color }} onClick=${() => { sonar('toque'); alElegir(j.id) }}>
          <span class="avatar-cara" style=${{ background: j.color }} aria-hidden="true">${j.emoji}</span>
          <span class="selector-nombre">${j.nombre}</span>
        </button>`)}
    </div>`
}

/** Tapa la pantalla hasta que el móvil llega a su dueño. La pone la plataforma en modo mesa (`aQuienToca`). */
export const Cortina = ({ jugador, alTocar }) => html`
  <button type="button" class="cortina" onClick=${alTocar} data-prueba="cortina" style=${{ '--color': jugador.color }}>
    <span class="cortina-pasa">Pasa el móvil a</span>
    <${Avatar} jugador=${jugador} tamano="xl" />
    <strong>${jugador.nombre}</strong>
    <span class="cortina-toca">Los demás, sin mirar.<br />${jugador.nombre}, toca la pantalla cuando lo tengas.</span>
  </button>`

// ───────────────────────── Tiempo ─────────────────────────

/** Anillo y número de una cuenta atrás. `fin` y `total` en ms, tal como los da la vista del motor. */
export function Cronometro({ fin, total, reloj = Date.now, tamano = 'l', conSonido = true }) {
  const falta = useRestante(fin, reloj)
  const segundos = segundosRestantes(fin, fin - falta)
  const antes = useRef(segundos)
  useEffect(() => {
    if (conSonido && segundos < antes.current && segundos <= 3 && segundos > 0) sonar('tic')
    antes.current = segundos
  }, [segundos])
  const parte = Math.min(1, falta / total)
  const largo = total >= 100_000 // más de 99 segundos no caben en el anillo: en minutos, 2:05
  return html`
    <div class=${clases('cronometro', `cronometro-${tamano}`, segundos <= 3 && 'cronometro-corre', largo && 'cronometro-largo')} role="timer" data-prueba="cronometro">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" class="cronometro-pista" />
        <circle cx="50" cy="50" r="44" class="cronometro-anillo" pathLength="1" stroke-dasharray=${`${parte} 1`} />
      </svg>
      <span>${largo ? `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}` : segundos}</span>
    </div>`
}

// ───────────────────────── Resultados ─────────────────────────

/** Clasificación completa. `unidad`: ['punto', 'puntos']. `resaltar`: un id. */
export const Marcador = ({ jugadores, puntuaciones, unidad = ['punto', 'puntos'], resaltar }) => html`
  <ol class="marcador" data-prueba="marcador">
    ${clasificar(jugadores, puntuaciones).map(({ jugador, puntos, puesto }) => html`
      <li key=${jugador.id} class=${jugador.id === resaltar ? 'activo' : ''} data-nombre=${jugador.nombre} data-puntos=${puntos}>
        <span class="marcador-puesto">${puesto}</span>
        <${Avatar} jugador=${jugador} tamano="s" />
        <span class="marcador-nombre">${jugador.nombre}</span>
        <span class="marcador-puntos">${plural(puntos, ...unidad)}</span>
      </li>`)}
  </ol>`

/** Los tres primeros puestos, en un podio. Con empates, comparten altura. */
export function Podio({ jugadores, puntuaciones }) {
  const filas = clasificar(jugadores, puntuaciones).slice(0, 3)
  const orden = filas.length === 3 ? [filas[1], filas[0], filas[2]] : filas
  return html`
    <div class="podio" data-prueba="podio">
      ${orden.map(({ jugador, puntos, puesto }) => html`
        <div key=${jugador.id} class=${`podio-puesto podio-${puesto}`}>
          <${Avatar} jugador=${jugador} tamano=${puesto === 1 ? 'l' : 'm'} nombre />
          <div class="podio-caja"><b>${['🥇', '🥈', '🥉'][puesto - 1]}</b><span>${puntos}</span></div>
        </div>`)}
    </div>`
}

const COLORES_CONFETI = ['#FF5A5F', '#FFD23F', '#3DBB5C', '#4F9DF3', '#A25DDC', '#F45BD0']

/** Lluvia de confeti por encima de todo, una vez. No sale si el sistema pide menos movimiento. */
export function Confeti({ cuantos = 60 }) {
  const papeles = useMemo(() => Array.from({ length: cuantos }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    background: COLORES_CONFETI[i % COLORES_CONFETI.length],
    animationDelay: `${Math.random() * 0.8}s`,
    animationDuration: `${2 + Math.random() * 1.6}s`,
    '--giro': `${Math.random() * 1080 - 540}deg`,
    '--deriva': `${Math.random() * 120 - 60}px`,
  })), [])
  return html`<div class="confeti" aria-hidden="true">${papeles.map((s) => html`<i style=${s} />`)}</div>`
}

// ───────────────────────── Mensajes ─────────────────────────

/** Diálogo propio (nada de alert ni confirm). Existe mientras se pinta; `alCerrar` con Escape o tocando fuera. */
export function Dialogo({ titulo, alCerrar, children, prueba = 'dialogo' }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return html`
    <dialog ref=${ref} class="dialogo" data-prueba=${prueba} aria-label=${titulo}
      onCancel=${(e) => { e.preventDefault(); alCerrar?.() }}
      onClick=${(e) => { if (e.target === ref.current) alCerrar?.() }}>
      <div class="dialogo-dentro">
        ${titulo && html`<h2>${titulo}</h2>`}
        ${children}
      </div>
    </dialog>`
}

/** Pregunta de sí o no, con el mismo aspecto en todas partes. */
export const Confirmar = ({ titulo, texto, si = 'Sí', no = 'No', alAceptar, alCerrar }) => html`
  <${Dialogo} titulo=${titulo} alCerrar=${alCerrar} prueba="confirmar">
    ${texto && html`<p>${texto}</p>`}
    <div class="dialogo-botones">
      <${Boton} tipo="secundario" alTocar=${alCerrar} prueba="confirmar-no">${no}<//>
      <${Boton} tipo="no" alTocar=${alAceptar} prueba="confirmar-si">${si}<//>
    </div>
  <//>`

/** Un mensaje dentro de la página. tipo: 'info' | 'exito' | 'error'. */
export const Aviso = ({ tipo = 'info', icono, children }) => html`
  <div class=${`aviso aviso-${tipo}`} role="status">
    <span aria-hidden="true">${icono ?? { info: '💡', exito: '✅', error: '⚠️' }[tipo]}</span>
    <div>${children}</div>
  </div>`

/** Las reglas de un juego, numeradas. */
export const Reglas = ({ reglas }) => html`<ol class="reglas">${reglas.map((r) => html`<li>${r}</li>`)}</ol>`
