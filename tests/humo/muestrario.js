// Muestrario: cada componente de js/ui/componentes.js, funcionando. Páginas: #1 a #6.
import { COLORES, EMOJIS } from '../../js/nucleo/jugadores.js'
import {
  Avatar, Aviso, Boton, BotonVoz, CampoTexto, Confirmar, Contador, Cortina, Cronometro, Cuerpo, Ficha, FichaNivel, html, Interruptor,
  ListaJugadores, Marcador, Pantalla, Pie, Podio, render, Segmentos, SelectorJugador, Tarjeta, TextoGrande, useState,
} from '../../js/ui/componentes.js'

const jugadores = ['Ana', 'Leo', 'Maximiliano', 'Hugo', 'Inés', 'Pablo', 'Vera', 'Bruno', 'Olga']
  .map((nombre, i) => ({ id: `j${i}`, nombre, nivel: (i % 4) + 1, color: COLORES[i], emoji: EMOJIS[i] }))
const puntos = { j0: 12, j1: 12, j2: 9, j3: 1 }
const ahora = Date.now()

function Botones() {
  return html`
    <${Pantalla} titulo="Botones y textos" alSalir=${() => {}} alAyuda=${() => {}} acento="#FFCB2E">
      <${Cuerpo}>
        <${TextoGrande}>Texto grande<//>
        <${TextoGrande}>Un texto grande algo más largo, que ocupa más de dos líneas<//>
        <p>Texto normal, <span class="suave">texto suave</span> y <small>letra pequeña</small>. <${BotonVoz} texto="Hola" /></p>
        <div><${Ficha}>Ficha<//> <${Ficha} icono="🌿" color="#3DBB5C">Con color<//> <${FichaNivel} nivel=${2} /></div>
        <${Aviso}>Un aviso normal.<//>
        <${Aviso} tipo="exito">Ha salido bien.<//>
        <${Aviso} tipo="error">Algo no ha ido bien.<//>
        <${Boton} tipo="secundario">Secundario<//>
        <${Boton} desactivado>Desactivado<//>
        <${Boton} tipo="suave">Suave<//>
      <//>
      <${Pie}><${Boton} grande icono="🎲">Principal y grande<//><//>
      <${Pie} fila><${Boton} tipo="no" icono="✘">No<//><${Boton} tipo="si" icono="✔">Sí<//><//>
    <//>`
}

function Formularios() {
  const [d, cambiar] = useState({ n: 5, si: true, tema: 'a', texto: '' })
  const poner = (clave) => (valor) => cambiar({ ...d, [clave]: valor })
  return html`
    <${Pantalla} titulo="Campos y opciones" acento="#2CC9B5">
      <${Cuerpo}>
        <${Tarjeta}>
          <${Contador} etiqueta="Rondas" ayuda="Entre 1 y 10" valor=${d.n} min=${1} max=${10} alCambiar=${poner('n')} />
          <${Interruptor} etiqueta="Ventaja por edad" valor=${d.si} alCambiar=${poner('si')} />
          <${Segmentos} etiqueta="Mecha" valor=${d.tema} alCambiar=${poner('tema')}
            opciones=${[{ valor: 'a', texto: 'Corta' }, { valor: 'b', texto: 'Normal' }, { valor: 'c', texto: 'Larga' }]} />
        <//>
        <${CampoTexto} etiqueta="Una palabra" valor=${d.texto} alCambiar=${poner('texto')} marcador="Escribe aquí" />
        <${CampoTexto} etiqueta="Una frase" varias valor=${d.texto} alCambiar=${poner('texto')} />
      <//>
    <//>`
}

function Votacion() {
  const [voto, votar] = useState('j2')
  return html`
    <${Pantalla} titulo="Jugadores" acento="#FF8FA3">
      <${Cuerpo}>
        <${SelectorJugador} jugadores=${jugadores.slice(0, 4)} elegido=${voto} alElegir=${votar} desactivados=${['j1']} />
        <${SelectorJugador} jugadores=${jugadores} elegido=${[voto, 'j5']} alElegir=${votar} />
        <${ListaJugadores} jugadores=${jugadores} puntos=${puntos} activo="j1" />
        <div class="centro">${['s', 'm', 'l', 'xl'].map((t) => html`<${Avatar} jugador=${jugadores[3]} tamano=${t} nombre />`)}</div>
      <//>
    <//>`
}

const Resultados = () => html`
  <${Pantalla} titulo="Tiempo y resultados" acento="#5AA9FF">
    <${Cuerpo}>
      <div style="display:flex;gap:12px;align-items:center">
        ${['l', 'm', 's'].map((t, i) => html`<${Cronometro} fin=${ahora + 1e6} total=${1e6 / (0.9 - i * 0.3)} reloj=${() => ahora + 1e6 - 42_000 / (i + 1)} tamano=${t} />`)}
      </div>
      <${Podio} jugadores=${jugadores} puntuaciones=${puntos} />
      <${Marcador} jugadores=${jugadores.slice(0, 5)} puntuaciones=${puntos} unidad=${['título', 'títulos']} resaltar="j2" />
    <//>
  <//>`

const Tapado = () => html`
  <${Pantalla} titulo="Cortina" acento="#9B7BFF"><${Cortina} jugador=${jugadores[2]} alTocar=${() => {}} /><//>`

const Dialogos = () => html`
  <${Pantalla} titulo="Diálogo"><${Confirmar} titulo="¿Seguro?" texto="Texto del diálogo." alAceptar=${() => {}} alCerrar=${() => {}} /><//>`

const PAGINAS = [Botones, Formularios, Votacion, Resultados, Tapado, Dialogos]
const pintar = () => {
  const Pagina = PAGINAS[Number(location.hash.slice(1) || 1) - 1]
  render(html`<${Pagina} key=${location.hash} />`, document.getElementById('app'))
}
addEventListener('hashchange', pintar)
pintar()
