// Crear una sala o entrar en una: el código y «mi perfil».
import { guardar, leer } from '../nucleo/almacen.js'
import { crearAzar } from '../nucleo/azar.js'
import { COLORES, crearPerfil, EMOJIS } from '../nucleo/jugadores.js'
import { usarEstilo } from '../nucleo/estilo.js'
import { crearSala, esCodigo, limpiarCodigo } from '../red/sala.js'
import { conectarTransporte } from '../red/transporte.js'
import { Aviso, Boton, CampoTexto, Cuerpo, html, Pantalla, Pie, Tarjeta, useState } from '../ui/componentes.js'
import { EditorJugador } from './jugadores.js'
import { ir } from './rutas.js'

usarEstilo(import.meta.url, 'sala.css')

let recienCreada = null // { codigo, perfil }: quien crea la sala ya ha dicho quién es

/** El perfil con el que se entra directamente en esa sala, si se acaba de crear aquí. */
export const perfilDeEntrada = (codigo) => (recienCreada?.codigo === codigo ? recienCreada.perfil : null)

export function CrearSala() {
  const [estado, setEstado] = useState({ creando: false, error: '' })
  async function crear(perfil) {
    setEstado({ creando: true, error: '' })
    try {
      const codigo = await crearSala(await conectarTransporte())
      recienCreada = { codigo, perfil }
      ir(`/sala/${codigo}`, { reemplazar: true })
    } catch (error) {
      setEstado({ creando: false, error: error.message })
    }
  }
  return html`
    <${MiPerfil} titulo="Crear sala" boton=${estado.creando ? 'Creando la sala…' : 'Crear sala'} ocupado=${estado.creando} error=${estado.error}
      alAceptar=${crear} />`
}

export function Unirse() {
  const [codigo, setCodigo] = useState('')
  const entrar = () => { if (esCodigo(codigo)) ir(`/sala/${codigo}`) }
  return html`
    <${Pantalla} titulo="Unirse a una sala" alSalir=${() => ir('/')}>
      <${Cuerpo} centrado>
        <h2>¿Qué código tiene la sala?</h2>
        <div class="sala-campo-codigo">
          <${CampoTexto} etiqueta="Código de cuatro letras" valor=${codigo} alCambiar=${(t) => setCodigo(limpiarCodigo(t))} alAceptar=${entrar}
            mayusculas="characters" maximo=${12} enfocar prueba="codigo" />
        </div>
        <p class="suave">Sale en el móvil de quien ha creado la sala. También puedes apuntar a su QR con la cámara.</p>
      <//>
      <${Pie}><${Boton} grande desactivado=${!esCodigo(codigo)} alTocar=${entrar} prueba="seguir-codigo">Seguir<//><//>
    <//>`
}

/** Quién eres en este móvil: nombre, edad, animal y color. Se recuerda para la próxima. */
export function MiPerfil({ titulo, boton, ocupado, error, aviso, alAceptar }) {
  const [perfil, setPerfil] = useState(() => leer('perfil') ?? perfilNuevo())
  function aceptar() {
    guardar('perfil', perfil)
    alAceptar(perfil)
  }
  return html`
    <${Pantalla} titulo=${titulo} alSalir=${() => ir('/')}>
      <${Cuerpo}>
        ${aviso && html`<${Aviso}>${aviso}<//>`}
        ${error && html`<${Aviso} tipo="error">${error}<//>`}
        <${Tarjeta}>
          <div class="sala-perfil">
            <span class="avatar-cara" aria-hidden="true" style=${{ background: perfil.color }}>${perfil.emoji}</span>
            <h2>¿Quién eres?</h2>
          </div>
          <${EditorJugador} jugador=${perfil} cambiar=${(parcial) => setPerfil((antes) => ({ ...antes, ...parcial }))} />
          <small>La edad se queda en este móvil: solo sirve para ajustar la dificultad.</small>
        <//>
      <//>
      <${Pie}>
        <${Boton} grande desactivado=${ocupado || !perfil.nombre} alTocar=${aceptar} prueba="aceptar-perfil">${perfil.nombre ? boton : 'Escribe tu nombre'}<//>
      <//>
    <//>`
}

// Cada móvil empieza con un animal y un color al azar, para que no salgan todos iguales.
function perfilNuevo() {
  const azar = crearAzar()
  return crearPerfil({ nombre: '', emoji: azar.elegir(EMOJIS), color: azar.elegir(COLORES) })
}
