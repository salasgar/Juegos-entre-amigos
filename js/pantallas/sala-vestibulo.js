// El vestíbulo de una sala: el código, quién ha entrado y el juego elegido. El anfitrión lo dirige.
import { guardar, leer } from '../nucleo/almacen.js'
import { buscarJuego, motivoNo } from '../juegos/registro.js'
import { enlaceDeSala } from '../red/transporte.js'
import {
  Avatar, Aviso, Boton, clases, Confirmar, Cuerpo, Dialogo, html, Pantalla, Pie, Reglas, Tarjeta, useEffect, useMemo, useState,
} from '../ui/componentes.js'
import { generate } from '../../vendor/qr.js'
import { ListaJuegos } from './catalogo.js'
import { AvisoEdad, useModulo, useOpciones } from './juego.js'
import { EditorJugador } from './jugadores.js'
import { SinConexion } from './sala-partida.js'

export function Vestibulo({ codigo, sesion, salir }) {
  const { foto, anfitrion } = sesion
  const { jugadores, publico, esAnfitrion } = foto
  const juego = publico.juego && buscarJuego(publico.juego)
  const modulo = useModulo(publico.juego)
  const [eligiendo, setEligiendo] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
  const motivo = juego && motivoNo(juego, { n: jugadores.length, modo: 'sala' })

  if (eligiendo) {
    return html`
      <${Pantalla} titulo="¿A qué jugamos?" alSalir=${() => setEligiendo(false)}>
        <${Cuerpo}>
          <div class="sala-catalogo">
            <${ListaJuegos} n=${jugadores.length} hayPeques=${jugadores.some((j) => j.nivel === 1)} modo="sala" alElegir=${(id) => { anfitrion.elegirJuego(id, leer(`opciones.${id}`, {})); setEligiendo(false) }} />
          </div>
        <//>
      <//>`
  }

  return html`
    <${Pantalla} titulo="Sala de juegos" alSalir=${() => setSaliendo(true)} iconoSalir="✕" textoSalir="Salir de la sala" acento=${juego?.color}>
      <${SinConexion} foto=${foto} />
      <${Cuerpo}>
        <${Invitacion} codigo=${codigo} />
        <${Presentes} sesion=${sesion} />
        ${juego
          ? html`<${JuegoElegido} key=${juego.id} juego=${juego} modulo=${modulo} sesion=${sesion} />`
          : html`<${Aviso} icono="🎲">${esAnfitrion ? 'Cuando estéis todos, elige un juego.' : `Esperando a que ${foto.anfitrion?.nombre ?? 'el anfitrión'} elija juego.`}<//>`}
      <//>
      <${Pie}>
        ${esAnfitrion
          ? html`
            ${juego && html`
              <${Boton} grande desactivado=${Boolean(motivo) || !modulo || !anfitrion} alTocar=${() => anfitrion.empezar()} prueba="empezar">${motivo || 'Empezar'}<//>`}
            <${Boton} tipo=${juego ? 'suave' : 'principal'} grande=${!juego} desactivado=${!anfitrion} alTocar=${() => setEligiendo(true)} prueba="elegir-juego">
              ${juego ? 'Cambiar de juego' : 'Elegir juego'}
            <//>`
          : juego && html`<p class="centro suave">${foto.anfitrion?.nombre} empezará la partida.</p>`}
      <//>
      ${saliendo && html`
        <${Confirmar} titulo=${esAnfitrion ? '¿Cerrar la sala?' : '¿Salir de la sala?'} si=${esAnfitrion ? 'Cerrar' : 'Salir'} no="Quedarme"
          texto=${esAnfitrion ? 'La has creado tú: si sales, se cierra para todos.' : 'Puedes volver a entrar con el mismo código.'}
          alAceptar=${salir} alCerrar=${() => setSaliendo(false)} />`}
    <//>`
}

function Invitacion({ codigo }) {
  const [copiado, setCopiado] = useState(false)
  const enlace = enlaceDeSala(codigo)
  async function compartir() {
    try {
      if (navigator.share) return await navigator.share({ title: 'Juegos entre amigos', text: `Entra en la sala ${codigo}`, url: enlace })
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch { /* ha cerrado el menú de compartir, o no hay permiso: quedan el código y el QR */ }
  }
  return html`
    <${Tarjeta} clase="sala-invitacion">
      <div class="sala-codigo">
        <span class="etiqueta">Código de la sala</span>
        <strong data-prueba="codigo-sala" aria-label=${[...codigo].join(' ')}>${codigo}</strong>
        <${Boton} tipo="secundario" alTocar=${compartir} prueba="compartir">${copiado ? 'Enlace copiado ✓' : 'Invitar'}<//>
      </div>
      <${CodigoQR} texto=${enlace} />
      <small>Desde otro móvil: apunta al QR con la cámara, o entra en <b>${`${location.host}${location.pathname}`.replace(/\/$/, '')}</b> y escribe el código.</small>
    <//>`
}

/** Siempre negro sobre blanco, también en oscuro: así lo leen todas las cámaras. */
function CodigoQR({ texto }) {
  const { lado, trazo } = useMemo(() => {
    const qr = generate(texto)
    let d = ''
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) d += `M${x + 3} ${y + 3}h1v1h-1z`
    return { lado: qr.size + 6, trazo: d }
  }, [texto])
  return html`
    <svg class="sala-qr" viewBox=${`0 0 ${lado} ${lado}`} role="img" aria-label="Código QR para entrar en la sala" shape-rendering="crispEdges">
      <rect width=${lado} height=${lado} fill="#fff" /><path d=${trazo} fill="#000" />
    </svg>`
}

/** Los que han entrado. Tocar el propio lo cambia; el anfitrión puede quitar a los demás. */
function Presentes({ sesion }) {
  const { foto, cliente, anfitrion } = sesion
  const { jugadores, yo, esAnfitrion } = foto
  const [borrador, setBorrador] = useState(null) // el perfil propio, mientras se cambia
  const [aQuitar, setAQuitar] = useState(null)

  function guardarPerfil() {
    guardar('perfil', borrador)
    cliente.cambiarPerfil(borrador)
    setBorrador(null)
  }

  return html`
    <section class="sala-presentes">
      <h2>${jugadores.length === 1 ? 'Solo estás tú' : `Sois ${jugadores.length}`}</h2>
      <ul class="lista-jugadores" data-prueba="presentes">
        ${jugadores.map((j) => {
          const mio = j.id === yo.id
          return html`
            <li key=${j.id} class=${clases(mio && 'activo', !j.conectado && 'sala-ausente')} data-nombre=${j.nombre} data-conectado=${j.conectado ? 'si' : 'no'}>
              <button type="button" disabled=${!mio && !esAnfitrion} data-prueba=${mio ? 'mi-ficha' : 'su-ficha'}
                aria-label=${mio ? `${j.nombre}: cambiar mi perfil` : j.nombre}
                onClick=${() => (mio ? setBorrador({ ...leer('perfil'), ...j }) : setAQuitar(j))}>
                <${Avatar} jugador=${j} tamano="s" />
                <span class="lista-nombre">${j.nombre}</span>
                ${mio ? html`<small>✎</small>` : !j.conectado && html`<small>sin conexión</small>`}
              </button>
            </li>`
        })}
      </ul>
      ${borrador && html`
        <${Dialogo} titulo="Mi perfil" alCerrar=${() => setBorrador(null)} prueba="editor">
          <${EditorJugador} jugador=${borrador} cambiar=${(parcial) => setBorrador((antes) => ({ ...antes, ...parcial }))} />
          <${Boton} alTocar=${guardarPerfil} prueba="hecho">Hecho<//>
        <//>`}
      ${aQuitar && html`
        <${Confirmar} titulo=${`¿Quitar a ${aQuitar.nombre} de la sala?`} texto="Puede volver a entrar con el código." si="Quitar" no="Volver"
          alAceptar=${() => { anfitrion?.echar(aQuitar.id); setAQuitar(null) }} alCerrar=${() => setAQuitar(null)} />`}
    </section>`
}

function JuegoElegido({ juego, modulo, sesion }) {
  const { esAnfitrion, jugadores } = sesion.foto
  return html`
    <${Tarjeta} clase="entra" acento=${juego.color}>
      <div class="sala-juego" data-prueba="juego-elegido">
        <span aria-hidden="true">${juego.icono}</span>
        <div><h2>${juego.nombre}</h2><p class="suave">${juego.lema}</p></div>
      </div>
      <${AvisoEdad} juego=${juego} modo="sala" jugadores=${jugadores} />
      ${modulo === null && html`<${Aviso} tipo="error">Este juego no se ha podido cargar en este móvil.<//>`}
      ${modulo && html`
        <details class="antesala-reglas" open=${!esAnfitrion}>
          <summary>Cómo se juega</summary>
          <${Reglas} reglas=${modulo.reglas} />
        </details>`}
    <//>
    ${modulo?.Opciones && esAnfitrion && html`<${OpcionesDelJuego} juego=${juego} modulo=${modulo} jugadores=${jugadores} sesion=${sesion} />`}`
}

function OpcionesDelJuego({ juego, modulo, jugadores, sesion }) {
  const [opciones, cambiar] = useOpciones(juego.id, modulo.motor, jugadores, 'sala')
  const texto = JSON.stringify(opciones)
  useEffect(() => { sesion.anfitrion?.ponerOpciones(opciones) }, [texto, sesion.anfitrion])
  return html`
    <${Tarjeta} acento=${juego.color}>
      <h2>Opciones</h2>
      <${modulo.Opciones} opciones=${opciones} cambiar=${cambiar} jugadores=${jugadores} modo="sala" />
    <//>`
}
