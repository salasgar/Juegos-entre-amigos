// Arnés de las pruebas de humo: servidor propio, Chrome sin cabeza con tamaño de móvil y ayudas para tocar la pantalla.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { COLORES, EMOJIS } from '../../js/nucleo/jugadores.js'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ESPERA = Number(process.env.HUMO_ESPERA_MS) || 8000
const NOMBRES = ['Ana', 'Leo', 'Maximiliano', 'Hugo', 'Inés', 'Pablo', 'Vera', 'Bruno', 'Olga', 'Nico', 'Sara', 'Iker']

/** Perfiles inventados con esos niveles: grupo([4, 1, 2]). El tercero tiene un nombre largo a propósito. */
export const grupo = (niveles) => niveles.map((nivel, i) => ({
  id: `j${i + 1}`, nombre: NOMBRES[i], edad: [0, 5, 9, 14, 40][nivel], nivel, color: COLORES[i], emoji: EMOJIS[i],
}))

/**
 * Ejecuta una prueba y cierra todo al acabar, vaya bien o mal:
 *   await prueba('Patata caliente', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/patata' }, async ({ pagina, … }) => { … })
 * Con `sala: true`, una pestaña por jugador y todos dentro de una sala (ver `abrirSala`).
 */
export async function prueba(nombre, opciones, pasos) {
  const inicio = Date.now()
  const app = await (opciones.sala ? abrirSala(opciones) : abrir(opciones))
  try {
    await pasos(app)
    app.comprobarConsola()
    console.log(`✔ ${nombre} (${((Date.now() - inicio) / 1000).toFixed(1)} s)`)
  } catch (error) {
    process.exitCode = 1
    console.error(`✖ ${nombre}\n${error.stack ?? error}`)
    if (app.errores.length) console.error('Consola del navegador:\n' + app.errores.join('\n'))
    await captura(app.pagina, `fallo-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, null, { revisar: false }).catch(() => {})
  } finally {
    await app.cerrar()
  }
}

/**
 * Abre la aplicación. Opciones:
 *   juegos     { id: 'código de su index.js' } → juegos de mentira que sustituyen a los de verdad
 *   jugadores  perfiles que ya están en el móvil (ver `grupo`)
 *   ruta       por dónde se entra: '#/', '#/juego/patata'…
 *   reloj      true → reloj que se puede adelantar con `adelantar(ms)`
 *   pestanas   cuántas páginas del mismo navegador (se devuelven en `paginas`)
 *   almacen    más claves guardadas: { ajustes: { voz: false } }
 *   raiz       otra copia del sitio que servir (para cambiarle cosas sin tocar la de verdad)
 *   ventana    tamaño de la pantalla, { width: 320, height: 568 } (390×844 si no se dice)
 */
export async function abrir({ raiz = RAIZ, ventana = { width: 390, height: 844 }, jugadores = [], ruta = '#/', reloj = false, pestanas = 1, almacen = {}, juegos = {}, uids = [] } = {}) {
  const servidor = await arrancarServidor(raiz)
  // Con launchServer se puede matar el proceso al acabar: cerrar por las buenas este Chrome tarda 30 s.
  const chrome = await chromium.launchServer({ channel: 'chrome', headless: true })
  const navegador = await chromium.connect(chrome.wsEndpoint())
  const errores = []
  const contexto = await navegador.newContext({
    viewport: ventana, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', colorScheme: 'dark',
  })
  contexto.setDefaultTimeout(ESPERA)
  await contexto.addInitScript(({ datos }) => {
    window.__pruebas = { vozMs: 150 } // la voz «acaba» enseguida y los toques seguidos cuentan todos
    if (localStorage.getItem('ja.sembrado')) return
    for (const [clave, valor] of Object.entries(datos)) localStorage.setItem(`ja.${clave}`, JSON.stringify(valor))
  }, { datos: { sembrado: true, jugadores, ...almacen } })
  if (reloj) await contexto.clock.install()
  for (const [id, codigo] of Object.entries(juegos)) {
    await contexto.route(`**/js/juegos/${id}/index.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: codigo }))
  }

  const paginas = []
  for (let i = 0; i < pestanas; i++) {
    const pagina = await contexto.newPage()
    vigilar(pagina, errores)
    if (uids[i]) await pagina.addInitScript((uid) => sessionStorage.setItem('ja.uid', uid), uids[i]) // quién es en una sala
    await pagina.goto(servidor.url + ruta)
    await pagina.waitForSelector('#app *', { state: 'attached' })
    paginas.push(pagina)
  }
  const [pagina] = paginas
  return {
    pagina, paginas, contexto, errores, url: servidor.url,
    tocar: (cual) => tocar(pagina, cual),
    esperarTexto: (texto) => esperarTexto(pagina, texto),
    /** Adelanta el reloj de la página (con `reloj: true`), disparando lo que tocara por el camino. */
    adelantar: (ms) => contexto.clock.runFor(ms),
    comprobarConsola() {
      if (errores.length) throw new Error('El navegador ha sacado errores por la consola')
    },
    async cerrar() {
      await contexto.close().catch(() => {})
      await chrome.kill().catch(() => {})
      servidor.parar()
    },
  }
}

/**
 * Una sala con todos dentro: una pestaña por jugador, y el primero es el anfitrión. Los ids de los jugadores son los de
 * `grupo` (j1, j2…). Opciones: jugadores, juego (si se da, el anfitrión ya lo ha elegido), y reloj, almacen y juegos
 * como en `abrir`. Además de lo de `abrir`, devuelve:
 *   codigo                           el de la sala
 *   de(quien)                        la pestaña de alguien, por nombre, id o número (0 es el anfitrión)
 *   tocarEn(quien, cual)             toca algo en su pestaña
 *   enTodas(async (pagina, jugador) => { … })   lo hace en cada pestaña, de una en una
 */
export async function abrirSala({ jugadores, juego, ruta = '?local#/', ...resto }) {
  const app = await abrir({ ...resto, ruta, pestanas: jugadores.length, jugadores: [], uids: jugadores.map((j) => j.id) })
  const { paginas } = app
  const de = (quien) => paginas[typeof quien === 'number' ? quien : jugadores.findIndex((j) => j.id === quien || j.nombre === quien)]
  try {
    await tocar(paginas[0], 'crear-sala')
    let codigo
    for (const [i, jugador] of jugadores.entries()) {
      const pagina = paginas[i]
      if (i > 0) await pagina.goto(`${app.url}?local#/sala/${codigo}`)
      await rellenarPerfil(pagina, jugador)
      codigo ??= await pagina.locator('[data-prueba="codigo-sala"]').innerText()
      await pagina.locator(`[data-prueba="presentes"] [data-nombre="${jugador.nombre}"]`).waitFor()
    }
    await paginas[0].locator(`[data-prueba="presentes"] li:nth-child(${jugadores.length})`).waitFor()
    if (juego) {
      await tocar(paginas[0], 'elegir-juego')
      await tocar(paginas[0], `juego-${juego}`)
      for (const pagina of paginas) await pagina.locator('[data-prueba="juego-elegido"]').waitFor()
    }
    return {
      ...app,
      codigo,
      de,
      tocarEn: (quien, cual) => tocar(de(quien), cual),
      async enTodas(hacer) { for (const [i, pagina] of paginas.entries()) await hacer(pagina, jugadores[i]) },
    }
  } catch (error) {
    if (app.errores.length) console.error('Consola del navegador:\n' + app.errores.join('\n'))
    await captura(app.pagina, 'fallo-al-abrir-la-sala', null, { revisar: false }).catch(() => {})
    await app.cerrar()
    throw error
  }
}

/** Dice quién es en la pantalla «¿Quién eres?» y acepta. */
export async function rellenarPerfil(pagina, { nombre, edad, emoji }) {
  await pagina.locator('[data-prueba="editar-nombre"]').fill(nombre)
  await pagina.locator('[data-prueba="editar-edad"]').fill(String(edad ?? ''))
  if (emoji) await pagina.locator(`[aria-label="Animal ${emoji}"]`).tap()
  await tocar(pagina, 'aceptar-perfil')
}

/** Toca lo que lleve `data-prueba="cual"` (o un selector CSS, si empieza por . # [ o lleva espacios). */
export async function tocar(pagina, cual) {
  await pagina.locator(selector(cual)).first().tap()
}

export const selector = (cual) => (/^[.#[]|\s/.test(cual) ? cual : `[data-prueba="${cual}"]`)

export async function esperarTexto(pagina, texto) {
  await pagina.getByText(texto).first().waitFor({ state: 'visible' })
}

/**
 * Guarda la pantalla en oscuro y en claro (`<nombre>-oscuro.png` y `<nombre>-claro.png`) y falla si algo se sale por los
 * lados. `carpeta` = '04-patata' → reparto/salidas/04-patata/; si no existe `reparto/`, en tests/humo/capturas/.
 */
export async function captura(pagina, nombre, carpeta, { revisar = true } = {}) {
  const base = existsSync(join(RAIZ, 'reparto')) && carpeta
    ? join(RAIZ, 'reparto', 'salidas', carpeta)
    : join(RAIZ, 'tests', 'humo', 'capturas', carpeta ?? '')
  mkdirSync(base, { recursive: true })
  for (const [tema, colorScheme] of [['claro', 'light'], ['oscuro', 'dark']]) {
    await pagina.emulateMedia({ colorScheme })
    await pagina.screenshot({ path: join(base, `${nombre}-${tema}.png`), animations: 'disabled', scale: 'css' })
  }
  if (revisar) await revisarDesborde(pagina, nombre)
}

/** Falla si algún elemento visible se sale de la pantalla por los lados o si un botón queda cortado por abajo. */
export async function revisarDesborde(pagina, nombre = 'pantalla') {
  const fuera = await pagina.evaluate(() => {
    const ancho = document.documentElement.clientWidth
    const alto = window.innerHeight
    return [...document.querySelectorAll('#app *')].filter((e) => {
      if (e.closest('.confeti, svg') || !e.checkVisibility?.({ visibilityProperty: true })) return false
      const r = e.getBoundingClientRect()
      if (!r.width || !r.height) return false
      if (r.right > ancho + 1 || r.left < -1) return true
      return e.matches('.pie button') && r.bottom > alto + 1
    }).slice(0, 5).map((e) => `<${e.tagName.toLowerCase()} class="${e.className}"> «${e.textContent.trim().slice(0, 40)}»`)
  })
  if (fuera.length) throw new Error(`En «${nombre}» se sale de la pantalla:\n  ${fuera.join('\n  ')}`)
}

function vigilar(pagina, errores) {
  pagina.on('pageerror', (e) => errores.push(`excepción: ${e.stack ?? e}`))
  pagina.on('console', (m) => {
    if (m.type() !== 'error') return
    // Que falte el index.js de un juego que aún no se ha hecho es lo normal: sale como «Próximamente».
    if (/404/.test(m.text()) && /\/js\/juegos\/[^/]+\/index\.js/.test(m.location().url)) return
    errores.push(`${m.text()} (${m.location().url})`)
  })
}

async function arrancarServidor(raiz) {
  const proceso = spawn('python3', [join(raiz, 'herramientas', 'servir.py'), '0'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const parar = () => proceso.kill()
  process.once('exit', parar)
  const url = await new Promise((resolver, rechazar) => {
    createInterface({ input: proceso.stdout }).once('line', resolver)
    proceso.once('exit', (codigo) => rechazar(new Error(`servir.py ha acabado con código ${codigo}`)))
  })
  return { url, parar }
}
