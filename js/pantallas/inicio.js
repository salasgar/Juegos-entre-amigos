import { borrar, leer } from '../nucleo/almacen.js'
import { leerVelada } from '../nucleo/clasificacion.js'
import { COLORES, EMOJIS } from '../nucleo/jugadores.js'
import { buscarJuego } from '../juegos/registro.js'
import { tipoTransporte } from '../red/transporte.js'
import { Boton, Confirmar, Cuerpo, html, Pie, Tarjeta, useAlmacen, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'
import { salaPendiente } from './sala.js'
import { VersionNueva } from './version.js'

export function Inicio() {
  const partida = useAlmacen('partida', () => leer('partida'))
  const [descartar, setDescartar] = useState(false)
  const juego = partida && buscarJuego(partida.juego)
  const haySalas = tipoTransporte() !== null
  const sala = haySalas && salaPendiente()
  return html`
    <div class="pantalla inicio">
      <main class="contenido">
        <${Cuerpo} centrado>
          <div class="corro">
            ${EMOJIS.map((emoji, i) => html`
              <span class="avatar-cara" aria-hidden="true" style=${{ background: COLORES[i], '--i': i }}>${emoji}</span>`)}
            <h1><span>Juegos</span> <small>entre</small> <span>amigos</span></h1>
          </div>
          <p class="inicio-lema">Trece juegos para jugar juntos, de 4 años en adelante. Solo hacen falta los móviles.</p>
          <${VersionNueva} />
          ${juego && html`
            <${Tarjeta} clase="inicio-seguir" acento=${juego.color}>
              <p><b>${juego.icono} ${juego.nombre}</b><br /><small>Hay una partida a medias</small></p>
              <div class="inicio-seguir-botones">
                <${Boton} alTocar=${() => ir('/partida')} prueba="seguir">Seguir<//>
                <${Boton} tipo="suave" alTocar=${() => setDescartar(true)} prueba="descartar">Descartar<//>
              </div>
            <//>`}
          ${sala && html`
            <${Tarjeta} clase="inicio-seguir">
              <p><b>Sala ${sala}</b><br /><small>Puedes volver a tu sitio</small></p>
              <${Boton} alTocar=${() => ir(`/sala/${sala}`)} prueba="volver-sala">Volver<//>
            <//>`}
        <//>
        <${Pie}>
          <${Boton} grande icono="📱" alTocar=${() => ir('/jugadores')} prueba="un-movil">Jugar con un móvil<//>
          <div class="inicio-salas">
            <${Boton} tipo="secundario" desactivado=${!haySalas} alTocar=${() => ir('/crear-sala')} prueba="crear-sala">Crear sala${!haySalas && html`<br /><small>Muy pronto</small>`}<//>
            <${Boton} tipo="secundario" desactivado=${!haySalas} alTocar=${() => ir('/unirse')} prueba="unirse">Unirse a una sala${!haySalas && html`<br /><small>Muy pronto</small>`}<//>
          </div>
          <nav class="inicio-enlaces">
            ${leerVelada().partidas > 0 && html`<${Boton} tipo="suave" alTocar=${() => ir('/marcador')} prueba="ir-marcador">🏆 Marcador<//>`}
            <${Boton} tipo="suave" alTocar=${() => ir('/ajustes')} prueba="ir-ajustes">⚙️ Ajustes<//>
          </nav>
        <//>
      </main>
      ${descartar && html`
        <${Confirmar} titulo="¿Descartar la partida?" texto="Se perderá la partida que estaba a medias." si="Descartar" no="Volver"
          alAceptar=${() => { borrar('partida'); setDescartar(false) }} alCerrar=${() => setDescartar(false)} />`}
    </div>`
}
