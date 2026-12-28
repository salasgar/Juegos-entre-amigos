// Arranque: tema, desbloqueo del sonido con el primer toque y la pantalla que diga la dirección.
import { ajustes } from './nucleo/ajustes.js'
import { suscribir } from './nucleo/almacen.js'
import { desbloquear } from './nucleo/sonido.js'
import { desbloquearVoz } from './nucleo/voz.js'
import { Ajustes } from './pantallas/ajustes.js'
import { Catalogo } from './pantallas/catalogo.js'
import { Inicio } from './pantallas/inicio.js'
import { Juego } from './pantallas/juego.js'
import { Jugadores } from './pantallas/jugadores.js'
import { Averiada, Partida } from './pantallas/partida.js'
import { Resultado } from './pantallas/resultado.js'
import { casa, useRuta } from './pantallas/rutas.js'
import { CrearSala, Unirse } from './pantallas/sala-entrada.js'
import { Sala } from './pantallas/sala.js'
import { Velada } from './pantallas/velada.js'
import { registrarServiceWorker } from './pantallas/version.js'
import { html, Pantalla, render, useErrorBoundary } from './ui/componentes.js'

const RUTAS = [
  ['/', Inicio],
  ['/jugadores', Jugadores],
  ['/catalogo', Catalogo],
  ['/juego/:id', Juego],
  ['/partida', Partida],
  ['/resultado', Resultado],
  ['/marcador', Velada],
  ['/crear-sala', CrearSala],
  ['/unirse', Unirse],
  ['/sala/:codigo', Sala],
  ['/ajustes', Ajustes],
]

function App() {
  const ruta = useRuta()
  for (const [patron, Pagina] of RUTAS) {
    const datos = casa(patron, ruta)
    if (datos) return html`<${Recogedor} key=${ruta} ruta=${ruta}><${Pagina} ...${datos} /><//>`
  }
  return html`<${Inicio} />`
}

/** Si una pantalla falla al pintarse (una partida guardada que ya no cuadra, un motor roto), un aviso y no una página en blanco. */
function Recogedor({ ruta, children }) {
  const [error] = useErrorBoundary((e) => console.error('La pantalla ha fallado:', e))
  if (!error) return children
  return html`
    <${Pantalla} titulo="Juegos entre amigos">
      <${Averiada} enSala=${ruta !== '/partida'} />
    <//>`
}

function ponerTema() {
  const { tema } = ajustes()
  document.documentElement.dataset.tema = tema
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--fondo').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo)
}

ponerTema()
suscribir('ajustes', ponerTema)
matchMedia('(prefers-color-scheme: light)').addEventListener('change', ponerTema)

// iPhone solo deja sonar y hablar después de un toque, y a veces vuelve a dormir el audio: se intenta en cada uno.
let vozLista = false
document.addEventListener('pointerup', () => {
  desbloquear()
  if (!vozLista) desbloquearVoz()
  vozLista = true
}, true)

render(html`<${App} />`, document.getElementById('app'))
registrarServiceWorker()
