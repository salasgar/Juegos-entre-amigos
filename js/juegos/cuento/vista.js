import { colorTexto } from '../../nucleo/jugadores.js'
import { sonar } from '../../nucleo/sonido.js'
import { plural } from '../../nucleo/texto.js'
import { callar, decir } from '../../nucleo/voz.js'
import {
  Avatar, Boton, BotonVoz, CampoTexto, clases, Contador, Cuerpo, Ficha, html, Marcador, Pie, Tarjeta, useEffect, useLectura, useRef, useState,
} from '../../ui/componentes.js'
import { Espera, ListaHechos } from '../../ui/espera.js'
import { MAXIMO } from './motor.js'

export function Vista(props) {
  const { vista, yo } = props
  const Fase = { recogida: Recogida, cuento: Cuento, voto: Voto, resultado: Resultado }[vista.fase]
  const jugador = (id) => props.jugadores.find((j) => j.id === id)
  // Una `key` por fase, cuento y hueco: así el campo sale vacío para la palabra siguiente.
  return Fase && html`<${Fase} key=${`${vista.fase}-${vista.numero}-${vista.peticion?.hueco}-${yo?.id}`} ...${props} jugador=${jugador} />`
}

const Numero = ({ vista }) => html`<${Ficha}>Cuento ${vista.numero} de ${vista.cuentos}<//>`

// ---------- Recogida ----------

function Recogida(props) {
  const { vista, yo, jugadores, enviar, modo, esAnfitrion } = props
  if (modo === 'sala' && !vista.peticion) {
    return html`
      <${Espera} jugadores=${jugadores} hechos=${vista.hechos} titulo="Faltan palabras" esAnfitrion=${esAnfitrion}
        forzar="Contar el cuento ya" alForzar=${() => enviar({ tipo: 'forzar' })}>
        <${Numero} vista=${vista} />
        <p class="cu-aviso">${vista.total === 0 ? 'Esta vez no te toca ninguna palabra. ¡Atención al cuento!' : '¡Ya están tus palabras!'}</p>
      <//>`
  }
  return html`<${Pedir} ...${props} />`
}

function Pedir({ vista, jugador, enviar, modo, esAnfitrion }) {
  const { peticion } = vista
  const quien = jugador(peticion.de)
  const [texto, setTexto] = useState('')
  const peque = peticion.nivel === 1
  const hablado = modo === 'mesa' ? `${quien.nombre}: ${peticion.pide}` : peticion.pide
  useLectura(hablado, { activa: peque })
  const listo = () => {
    if (texto.trim()) enviar({ tipo: 'palabra', hueco: peticion.hueco, texto })
  }
  return html`
    <${Cuerpo} key="pedir">
      <div class="cu-pedir">
        <${Numero} vista=${vista} />
        <small class="suave">Palabra ${vista.hechas + 1} de ${vista.total}</small>
        ${modo === 'mesa' && html`<p class="cu-quien"><${Avatar} jugador=${quien} tamano="m" /><b>${quien.nombre}</b></p>`}
        <div class="cu-voz"><span class="cu-emoji" aria-hidden="true">${peticion.emoji}</span><${BotonVoz} texto=${hablado} /></div>
        <p class=${clases('cu-pide', peque && 'cu-pide-grande')} data-prueba="pide">${peticion.pide}</p>
        <${CampoTexto} etiqueta="Escríbelo aquí" valor=${texto} alCambiar=${setTexto} alAceptar=${listo} maximo=${MAXIMO} prueba="palabra" />
        <small class="suave">Escribe ${peticion.forma}. Por ejemplo: «${peticion.ej}».</small>
        ${peque && html`<small class="suave">Dilo y que lo escriba alguien que no esté jugando.</small>`}
      </div>
    <//>
    <${Pie}>
      <${Boton} grande desactivado=${!texto.trim()} alTocar=${listo} prueba="listo">Listo<//>
      ${modo === 'mesa' && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'ejemplo', hueco: peticion.hueco })} prueba="ejemplo">No se me ocurre<//>`}
      ${modo === 'sala' && esAnfitrion && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Contar el cuento sin esperar<//>`}
    <//>`
}

// ---------- El cuento ----------

/** El cuento partido en frases: la voz de algunos navegadores se corta si se le da todo de golpe. */
const frases = (trozos) => trozos.map((t) => t.t ?? t.palabra).join('').match(/[^.!?…]+[.!?…]*[»”"]?\s*/g) ?? []

/** El texto con las palabras resaltadas en el color de quien las puso. `palabra(trozo)` dibuja cada una. */
function Texto({ vista, palabra }) {
  return html`
    <div class="cu-hoja">
      <h2 data-prueba="titulo">${vista.titulo}</h2>
      <small class="suave">${vista.clase}</small>
      <p class="cu-texto" data-prueba="texto">${vista.trozos.map((t, i) => (t.t !== undefined ? t.t : palabra(t, i)))}</p>
    </div>`
}

const estiloDe = (autor) => (autor ? `background: ${autor.color}; color: ${colorTexto(autor.color)}` : undefined)
const Marca = ({ autor, palabra }) => html`
  ${autor && html`<span class="cu-autor" aria-label=${`de ${autor.nombre}`}>${autor.emoji}</span>`}${palabra}`

/** Lee el cuento en voz alta, frase a frase. Una lectura nueva no empieza mientras otra sigue en marcha. */
function useLecturaDelCuento(vista) {
  const [leyendo, setLeyendo] = useState(false)
  const turno = useRef(0)
  const enCurso = useRef(false)
  async function leer() {
    if (enCurso.current) return
    enCurso.current = true
    const mio = ++turno.current
    setLeyendo(true)
    for (const frase of [`${vista.titulo}.`, ...frases(vista.trozos)]) {
      if (mio !== turno.current || !(await decir(frase))) break
    }
    if (mio === turno.current) {
      enCurso.current = false
      setLeyendo(false)
    }
  }
  const parar = () => {
    turno.current += 1
    enCurso.current = false
    callar()
    setLeyendo(false)
  }
  useEffect(() => () => {
    turno.current += 1
    callar()
  }, [])
  return { leyendo, leer, parar }
}

function Cuento({ vista, jugador, enviar, modo, esAnfitrion }) {
  const lee = modo === 'mesa' || esAnfitrion // en sala solo suena un móvil
  const { leyendo, leer, parar } = useLecturaDelCuento(vista)
  useEffect(() => {
    sonar('redoble')
    const espera = lee && setTimeout(leer, 600)
    return () => clearTimeout(espera)
  }, [])
  return html`
    <${Cuerpo} key="cuento">
      <div class="centro"><${Numero} vista=${vista} /></div>
      <${Texto} vista=${vista} palabra=${(t, i) => {
        const autor = jugador(t.de)
        return html`<span key=${i} class=${clases('cu-palabra', !autor && 'cu-de-nadie')} style=${estiloDe(autor)}><${Marca} autor=${autor} palabra=${t.palabra} /></span>`
      }} />
    <//>
    <${Pie}>
      ${lee && html`
        <${Boton} tipo="secundario" icono=${leyendo ? '⏹' : '🔊'} alTocar=${leyendo ? parar : leer} prueba="leer">${leyendo ? 'Parar' : 'Volver a oírlo'}<//>`}
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'votar-ya' })} prueba="votar-ya">Votar la mejor palabra<//>`
        : html`<p class="centro suave">Cuando acabe el cuento, quien dirige la partida abre la votación.</p>`}
    <//>`
}

// ---------- Voto y resultado ----------

function Voto({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  const [elegida, setElegida] = useState(vista.miVoto)
  const sala = modo === 'sala'
  const voto = sala && vista.votantes.includes(yo.id)
  const trozo = vista.trozos.find((t) => t.h === elegida)
  const palabra = trozo && (trozo.original ?? trozo.palabra)
  const votado = vista.miVoto !== null && elegida === vista.miVoto
  const lee = modo === 'mesa' || esAnfitrion // en sala solo suena un móvil
  const { leyendo, leer, parar } = useLecturaDelCuento(vista)
  return html`
    <${Cuerpo} key="voto">
      <div class="centro pila">
        <h2>¿Cuál ha sido la mejor palabra?</h2>
        <p class="suave">${!sala ? 'Elegidla entre todos y tocadla.' : voto ? 'Toca una que no sea tuya.' : 'Todas las palabras son tuyas: esta vez no votas.'}</p>
      </div>
      <${Texto} vista=${vista} palabra=${(t, i) => {
        const autor = jugador(t.de)
        const vale = autor && (!sala || t.de !== yo.id)
        return html`
          <button key=${i} type="button" class=${clases('cu-palabra', !autor && 'cu-de-nadie', vale ? 'cu-votable' : 'cu-no', elegida === t.h && 'cu-elegida')}
            style=${estiloDe(autor)} disabled=${!vale} aria-pressed=${elegida === t.h} data-prueba=${vale ? `voto-${t.h}` : undefined}
            onClick=${() => setElegida(t.h)}><${Marca} autor=${autor} palabra=${t.palabra} /></button>`
      }} />
      ${sala && html`<${ListaHechos} jugadores=${jugadores.filter((j) => vista.votantes.includes(j.id))} hechos=${vista.hanVotado} />`}
    <//>
    <${Pie}>
      ${!sala && html`
        <${Boton} grande desactivado=${elegida === null} alTocar=${() => enviar({ tipo: 'elegir', hueco: elegida })} prueba="votar">
          ${palabra ? 'Esta es la mejor' : 'Tocad una palabra'}
        <//>
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Ninguna: seguir<//>`}
      ${voto && (votado
        ? html`<p class="centro cu-votado" data-prueba="votado">Has votado «${palabra}» ✓<br /><small>Puedes cambiarlo hasta que voten todos</small></p>`
        : html`<${Boton} grande desactivado=${elegida === null} alTocar=${() => enviar({ tipo: 'votar', hueco: elegida })} prueba="votar">
            ${palabra ? 'Votar esta palabra' : 'Toca una palabra'}
          <//>`)}
      ${sala && esAnfitrion && html`
        <${Boton} tipo="suave" alTocar=${() => enviar({ tipo: 'forzar' })} prueba="forzar">Cerrar la votación ya<//>`}
      ${lee && html`
        <${Boton} tipo="suave" icono=${leyendo ? '⏹' : '🔊'} alTocar=${leyendo ? parar : leer} prueba="leer">${leyendo ? 'Parar' : 'Volver a oír el cuento'}<//>`}
    <//>`
}

function Resultado({ vista, yo, jugadores, jugador, enviar, modo, esAnfitrion }) {
  useEffect(() => { sonar(vista.recuento.length ? 'fanfarria' : 'fallo') }, [])
  const trozo = (hueco) => vista.trozos.find((t) => t.h === hueco)
  const mas = vista.recuento[0]?.votos
  return html`
    <${Cuerpo} key="resultado">
      <div class="cu-cabeza">
        <${Numero} vista=${vista} />
        <h2>${!vista.recuento.length ? 'Esta vez no hay ganadora' : vista.recuento.filter((x) => x.votos === mas).length > 1 ? 'Las mejores palabras' : 'La mejor palabra'}</h2>
      </div>
      <ul class="cu-recuento" data-prueba="recuento">
        ${vista.recuento.map((x) => {
          const { palabra: montada, original, de } = trozo(x.hueco)
          const palabra = original ?? montada
          const autor = jugador(de)
          return html`
            <li key=${x.hueco}>
              <${Tarjeta} clase=${clases('cu-ganadora entra', x.votos === mas && 'cu-primera')}>
                <${Avatar} jugador=${autor} tamano="m" />
                <p><strong>«${palabra}»</strong>
                  <small>de ${autor.nombre}${modo === 'sala' ? ` · ${plural(x.votos, 'voto')}` : ''}</small></p>
                <b>+${x.puntos}</b>
              <//>
            </li>`
        })}
      </ul>
      <h2 class="centro">Clasificación</h2>
      <${Marcador} jugadores=${jugadores} puntuaciones=${vista.puntos} resaltar=${yo?.id} />
    <//>
    <${Pie}>
      ${esAnfitrion
        ? html`<${Boton} grande alTocar=${() => enviar({ tipo: 'seguir' })} prueba="siguiente">${vista.numero < vista.cuentos ? 'Siguiente cuento' : 'Ver la clasificación'}<//>`
        : html`<p class="centro suave">Quien dirige la partida pasa al siguiente.</p>`}
    <//>`
}

export function Opciones({ opciones, cambiar }) {
  return html`<${Contador} etiqueta="Cuentos" valor=${opciones.cuentos} min=${1} max=${5} alCambiar=${(cuentos) => cambiar({ cuentos })} prueba="cuentos" />`
}
