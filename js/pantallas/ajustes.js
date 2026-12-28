import { ajustes, cambiarAjustes } from '../nucleo/ajustes.js'
import { borrarTodo } from '../nucleo/almacen.js'
import { sonar } from '../nucleo/sonido.js'
import { vibrar } from '../nucleo/vibracion.js'
import { decir } from '../nucleo/voz.js'
import { Boton, Confirmar, Cuerpo, html, Interruptor, Pantalla, Segmentos, Tarjeta, useAlmacen, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'

export function Ajustes() {
  const a = useAlmacen('ajustes', ajustes)
  const [seguro, setSeguro] = useState(false)
  return html`
    <${Pantalla} titulo="Ajustes" alSalir=${() => ir('/')}>
      <${Cuerpo}>
        <${Tarjeta}>
          <${Interruptor} etiqueta="Sonido" valor=${a.sonido} prueba="sonido"
            alCambiar=${(sonido) => { cambiarAjustes({ sonido }); sonar('acierto') }} />
          <${Interruptor} etiqueta="Voz" ayuda="Lee en voz alta los retos de los peques" valor=${a.voz} prueba="voz"
            alCambiar=${(voz) => { cambiarAjustes({ voz }); if (voz) decir('¡Hola! Yo leo los retos.') }} />
          <${Interruptor} etiqueta="Vibración" ayuda="En iPhone no está disponible" valor=${a.vibracion} prueba="vibracion"
            alCambiar=${(vibracion) => { cambiarAjustes({ vibracion }); vibrar(80) }} />
        <//>
        <${Tarjeta}>
          <${Segmentos} etiqueta="Aspecto" valor=${a.tema} alCambiar=${(tema) => cambiarAjustes({ tema })} prueba="tema"
            opciones=${[{ valor: 'auto', texto: 'Como el móvil' }, { valor: 'claro', texto: 'Claro' }, { valor: 'oscuro', texto: 'Oscuro' }]} />
        <//>
        <${Tarjeta}>
          <h3>Tus datos</h3>
          <p><small>Los nombres y las edades se guardan solo en este móvil. Al jugar en una sala, el nombre, el animal y el nivel (nunca la edad) pasan por la sala mientras dura.</small></p>
          <${Boton} tipo="secundario" alTocar=${() => setSeguro(true)} prueba="borrar-datos">Borrar los datos de este móvil<//>
        <//>
      <//>
      ${seguro && html`
        <${Confirmar} titulo="¿Borrarlo todo?" texto="Se borran los jugadores, el marcador, los ajustes y la partida a medias." si="Borrar" no="Volver"
          alAceptar=${() => { borrarTodo(); setSeguro(false); ir('/') }} alCerrar=${() => setSeguro(false)} />`}
    <//>`
}
