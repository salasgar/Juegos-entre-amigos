// Una sala, de principio a fin: entrar, vestíbulo, partida y resultado. Todo pasa en la misma dirección, `#/sala/BCDF`,
// así que recargar la página devuelve a cada uno a su sitio.
import { borrar, guardar, leer } from '../nucleo/almacen.js'
import { mantenerEncendida } from '../nucleo/pantalla.js'
import { cargarJuego } from '../juegos/registro.js'
import { crearAnfitrion } from '../red/anfitrion.js'
import { crearCliente } from '../red/cliente.js'
import { CADUCA, esCodigo, limpiarCodigo } from '../red/sala.js'
import { conectarTransporte } from '../red/transporte.js'
import { Aviso, Boton, Cuerpo, html, Pantalla, Pie, useEffect, useReducer, useRef, useState } from '../ui/componentes.js'
import { ir } from './rutas.js'
import { MiPerfil, perfilDeEntrada } from './sala-entrada.js'
import { PartidaEnSala, ResultadoEnSala } from './sala-partida.js'
import { Vestibulo } from './sala-vestibulo.js'

/** La sala en la que estaba este móvil, si aún puede existir: para volver desde el inicio. */
export function salaPendiente() {
  const sala = leer('sala')
  return sala && Date.now() - sala.hora < CADUCA ? sala.codigo : null
}

export function Sala({ codigo: escrito }) {
  const codigo = limpiarCodigo(escrito)
  useEffect(() => { if (codigo !== escrito && esCodigo(codigo)) ir(`/sala/${codigo}`, { reemplazar: true }) }, [])
  return esCodigo(codigo) ? html`<${EnSala} codigo=${codigo} />` : html`<${NoHay} codigo=${escrito} />`
}

function EnSala({ codigo }) {
  const sesion = useSesion(codigo)
  const [perfil, setPerfil] = useState(() => perfilDeEntrada(codigo))
  const { foto, error } = sesion
  const situacion = foto?.situacion ?? 'cargando'

  useEffect(() => mantenerEncendida(), [])
  useEffect(() => { if (situacion === 'fuera' && perfil) sesion.cliente.entrar(perfil) }, [situacion, perfil])
  useEffect(() => {
    if (['vestibulo', 'partida', 'resultado'].includes(situacion)) guardar('sala', { codigo, hora: Date.now() })
    if (['no-existe', 'cerrada', 'echado'].includes(situacion)) borrar('sala')
  }, [situacion])

  function salir() {
    if (foto?.esAnfitrion) sesion.anfitrion?.cerrarSala()
    sesion.cliente?.salir()
    if (foto?.esAnfitrion || situacion !== 'partida') borrar('sala') // a mitad de partida se le guarda el sitio
    ir('/', { reemplazar: true })
  }

  if (error) return html`<${Mensaje} tipo="error" boton="Volver a intentarlo" alTocar=${sesion.reintentar}>${error}<//>`
  switch (situacion) {
    case 'no-existe': return html`<${NoHay} codigo=${codigo} />`
    case 'cerrada': return html`<${Mensaje} icono="👋">La sala se ha cerrado. ¡Hasta la próxima!<//>`
    case 'echado': return html`<${Mensaje} icono="🚪">Ya no estás en la sala. Si ha sido sin querer, vuelve a entrar con el código ${codigo}.<//>`
    case 'llena': return html`<${Mensaje}>La sala ${codigo} está llena.<//>`
    case 'fuera':
    case 'esperar-turno':
      if (!perfil && !foto.yo) {
        return html`<${MiPerfil} titulo=${`Sala ${codigo}`} boton="Entrar" alAceptar=${setPerfil}
          aviso=${situacion === 'esperar-turno' && 'Hay una partida en marcha. Entrarás cuando se elija otro juego.'} />`
      }
      if (situacion === 'fuera') break
      return html`
        <${Pantalla} titulo=${`Sala ${codigo}`} alSalir=${salir}>
          <${Cuerpo} centrado>
            <span class="sala-espera" aria-hidden="true">⏳</span>
            <h2>Hay una partida en marcha</h2>
            <p class="suave">Entrarás en cuanto se elija otro juego. No hace falta que toques nada.</p>
          <//>
        <//>`
    case 'vestibulo': return html`<${Vestibulo} codigo=${codigo} sesion=${sesion} salir=${salir} />`
    case 'partida': return html`<${PartidaEnSala} key=${foto.publico.p} sesion=${sesion} salir=${salir} />`
    case 'resultado': return html`<${ResultadoEnSala} key=${foto.publico.p} sesion=${sesion} salir=${salir} />`
  }
  return html`
    <${Pantalla} titulo=${`Sala ${codigo}`} alSalir=${salir}>
      <${Cuerpo} centrado>
        <span class="sala-espera" aria-hidden="true">📡</span>
        <p>${foto?.anfitrion?.conectado === false ? `Esperando a que vuelva ${foto.anfitrion.nombre}…` : 'Conectando con la sala…'}</p>
      <//>
    <//>`
}

/**
 * La conexión de este móvil con la sala: { foto, cliente, anfitrion, reloj, error, reintentar }. `foto` es lo que se ve
 * (cliente.js); `anfitrion` solo existe en el móvil que lleva la partida.
 */
function useSesion(codigo) {
  const [, repintar] = useReducer((n) => n + 1, 0)
  const [intento, reintentar] = useReducer((n) => n + 1, 0)
  const ref = useRef({})
  useEffect(() => {
    const s = ref.current = { foto: null, cliente: null, anfitrion: null, error: '' }
    let vigente = true
    let soltarTurno = null

    function fallar(error) {
      console.error('La sala no funciona:', error)
      if (!vigente) return
      s.error = error?.message || 'No se ha podido conectar con la sala.'
      repintar()
    }

    conectarTransporte().then(({ transporte, uid }) => {
      if (!vigente) return
      s.reloj = transporte.horaServidor
      s.cliente = crearCliente({
        transporte,
        codigo,
        uid,
        alCambiar() {
          s.foto = s.cliente.foto()
          repintar()
          if (!s.foto.esAnfitrion || soltarTurno) return
          const cargarMotor = async (id) => (await cargarJuego(id))?.motor ?? null
          soltarTurno = pedirTurno(`ja.${codigo}.${uid}`, () => {
            crearAnfitrion({ transporte, codigo, uid, cargarMotor }).then((anfitrion) => {
              if (!vigente) return anfitrion.parar()
              s.anfitrion = anfitrion
              repintar()
            }).catch(fallar)
          })
        },
      })
    }).catch(fallar)

    return () => {
      vigente = false
      s.anfitrion?.parar()
      soltarTurno?.()
      s.cliente?.ausentarse()
    }
  }, [codigo, intento])
  return { ...ref.current, reintentar }
}

/**
 * Si el anfitrión abre la sala en dos pestañas, solo una puede llevar la partida: la otra espera a que se cierre la
 * primera. Llama a `hacer` cuando toque y devuelve la función para dejar el sitio.
 */
function pedirTurno(nombre, hacer) {
  let soltar = () => {}
  if (!navigator.locks) {
    hacer()
    return soltar
  }
  const corte = new AbortController()
  navigator.locks.request(nombre, { signal: corte.signal }, () => new Promise((resolver) => {
    soltar = resolver
    hacer()
  })).catch(() => {}) // se ha ido antes de que le tocara
  return () => {
    corte.abort()
    soltar()
  }
}

const NoHay = ({ codigo }) => html`
  <${Mensaje} icono="🔎" boton="Probar otro código" alTocar=${() => ir('/unirse', { reemplazar: true })}>
    No hay ninguna sala con el código «${codigo}». Mira que esté bien escrito.
  <//>`

const Mensaje = ({ tipo, icono, boton, alTocar, children }) => html`
  <${Pantalla} titulo="Sala" alSalir=${() => ir('/', { reemplazar: true })}>
    <${Cuerpo} centrado><${Aviso} tipo=${tipo} icono=${icono}>${children}<//><//>
    <${Pie}>
      ${boton && html`<${Boton} alTocar=${alTocar} prueba="mensaje-boton">${boton}<//>`}
      <${Boton} tipo=${boton ? 'secundario' : 'principal'} alTocar=${() => ir('/', { reemplazar: true })} prueba="mensaje-inicio">Ir al inicio<//>
    <//>
  <//>`
