import { leer } from '../nucleo/almacen.js'
import { ganadores } from '../nucleo/clasificacion.js'
import { sonar } from '../nucleo/sonido.js'
import { enumerar } from '../nucleo/texto.js'
import { buscarJuego } from '../juegos/registro.js'
import { Boton, Confeti, Cuerpo, html, Marcador, Pantalla, Pie, Podio, useEffect, useMemo } from '../ui/componentes.js'
import { empezarPartida, useModulo } from './juego.js'
import { ir } from './rutas.js'

export function Resultado() {
  const resultado = useMemo(() => leer('resultado'), [])
  const modulo = useModulo(resultado?.juego)
  useEffect(() => { if (!resultado) ir('/', { reemplazar: true }) }, [])
  if (!resultado) return null
  const { jugadores, opciones } = resultado
  const juego = buscarJuego(resultado.juego)
  return html`
    <${Pantalla} titulo=${juego.nombre} acento=${juego.color} alSalir=${() => ir('/')} textoSalir="Ir al inicio">
      <${Cuerpo}><${Clasificacion} ...${resultado} /><//>
      <${Pie}>
        <${Boton} desactivado=${!modulo} prueba="otra-partida"
          alTocar=${() => empezarPartida(juego.id, modulo.motor, jugadores, opciones, { reemplazar: true })}>Otra partida<//>
        <div class="pie-pareja">
          <${Boton} tipo="secundario" alTocar=${() => ir('/catalogo')} prueba="otro-juego">Otro juego<//>
          <${Boton} tipo="secundario" alTocar=${() => ir('/marcador')} prueba="ir-marcador">🏆 Marcador<//>
        </div>
      <//>
    <//>`
}

/** Quién gana, el podio y la lista completa. Vale para la mesa y para la sala. */
export function Clasificacion({ jugadores, puntuaciones, unidad, yo }) {
  const primeros = ganadores(jugadores, puntuaciones)
  useEffect(() => { if (primeros.length) sonar('fanfarria') }, [])
  const titular = primeros.length === 0
    ? (jugadores.length === 1 ? '¡Partida terminada!' : 'Hoy no gana nadie')
    : primeros.length === jugadores.length
      ? '¡Empate de todos!'
      : primeros.length === 1 ? `¡Gana ${primeros[0].nombre}!` : `¡Empate entre ${enumerar(primeros.map((j) => j.nombre))}!`
  return html`
    ${primeros.length > 0 && html`<${Confeti} />`}
    <h2 class="titular" data-prueba="titular">${titular}</h2>
    ${jugadores.length > 1 && html`<${Podio} jugadores=${jugadores} puntuaciones=${puntuaciones} />`}
    <${Marcador} jugadores=${jugadores} puntuaciones=${puntuaciones} unidad=${unidad} resaltar=${yo} />`
}
