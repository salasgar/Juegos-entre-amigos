// Humo de todo: cada juego del registro, en cada modo que tenga, con el mínimo y con el máximo de jugadores y niveles
// mezclados (con un peque). Lo juega un «mono» que toca lo que haya en pantalla, escribe en los campos, dibuja y deja
// correr el reloj hasta la clasificación. Por el camino recarga a mitad de partida (mesa, anfitrión y un invitado) y,
// al final, prueba «Otra partida» (con el mínimo) y «Otro juego» (con el máximo). Falla con un error de consola, una
// pantalla en blanco o una partida que no acaba. Al final, que una partida guardada rota o un enlace raro no dejen la
// página en blanco.
//   node tests/humo/todo.humo.mjs                 todo
//   node tests/humo/todo.humo.mjs cumbre sala     solo lo que case con esas palabras (juego, modo, «min», «max», «errores»)
import { JUEGOS } from '../../js/juegos/registro.js'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '21-revision'
const ESPERA = Number(process.env.HUMO_ESPERA_MS) || 8000
const filtros = process.argv.slice(2)

// Lo que el mono no toca: salir, ayuda, compartir, ajustes y lo que se prueba aparte al final.
const NO_TOCAR = new Set([
  'salir', 'ayuda', 'cerrar-ayuda', 'terminar-partida', 'cerrar-sala', 'compartir', 'actualizar', 'version-nueva',
  'ir-ajustes', 'ir-marcador', 'otro-juego', 'otra-partida', 'borrar-datos', 'quitar', 'editar', 'descartar',
])
const PALABRAS = ['sol', 'mesa', 'gato', 'pan', 'luna', 'río', 'casa', 'nube', 'tren', 'flor', 'oso', 'mar']

/** Niveles mezclados empezando por un peque: [1, 4, 2, 3, 1, 4…]. */
const niveles = (n) => Array.from({ length: n }, (_, i) => [1, 4, 2, 3][i % 4])

/** Azar con semilla, para que un fallo se pueda repetir. */
function azarCon(semilla) {
  let s = semilla >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}

const casos = []
for (const juego of JUEGOS) {
  for (const modo of juego.modos) {
    for (const [cual, n] of [['min', juego.min], ['max', juego.max]]) {
      const nombre = `${juego.nombre} · ${modo} · ${n} ${n === 1 ? 'jugador' : 'jugadores'}`
      const claves = [juego.id, modo, cual]
      if (filtros.every((f) => claves.includes(f))) casos.push({ juego, modo, cual, n, nombre })
    }
  }
}

/**
 * Una mirada a la pestaña, en una sola consulta: si ya enseña la clasificación, su firma (para saber si algo cambia), si
 * hay algo a la vista y lo que se puede hacer, marcado con data-mono="i" para tocarlo después. Tipos: 'boton', 'campo',
 * 'lienzo' y 'zonas' (las de Dedos rápidos). Con `reescribir`, también los campos que ya tienen algo.
 */
const mirar = (pagina, reescribir = false) => pagina.evaluate(([prohibidos, reescribir]) => {
  const visible = (e) => e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0
  // Que no lo tape nada (un diálogo abierto, por ejemplo). Lo que queda fuera de la pantalla se da por bueno: se desplaza.
  const alcanzable = (e) => {
    const r = e.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true
    const encima = document.elementFromPoint(x, y)
    return Boolean(encima && (e === encima || e.contains(encima)))
  }
  document.querySelectorAll('[data-mono]').forEach((e) => e.removeAttribute('data-mono'))
  const lista = []
  const marcar = (e, tipo, extra = {}) => { e.dataset.mono = String(lista.length); lista.push({ tipo, ...extra }) }
  const raiz = document.querySelector('#app')
  const titular = raiz.querySelector('[data-prueba="titular"]')
  for (const e of raiz.querySelectorAll('button, [role="button"]')) {
    if (!visible(e) || e.disabled || e.getAttribute('aria-disabled') === 'true' || !alcanzable(e)) continue
    if (prohibidos.includes(e.dataset.prueba) || e.closest('header, .cabecera, .salir-flotante')) continue
    if (/^(Salir|Ir al inicio|Menos|Más)/.test(e.getAttribute('aria-label') ?? '')) continue
    const principal = Boolean(e.closest('.pie')) && !/secundario|suave/.test(e.className)
    marcar(e, 'boton', { peso: e.dataset.prueba === 'forzar' ? 0.3 : principal ? 3 : 1, prueba: e.dataset.prueba ?? e.textContent.trim().slice(0, 30) })
  }
  for (const e of raiz.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea')) {
    if (visible(e) && !e.disabled && !e.readOnly && (reescribir || e.value === '')) marcar(e, 'campo', { numero: e.inputMode === 'numeric' || e.type === 'number', max: e.maxLength })
  }
  for (const e of raiz.querySelectorAll('canvas')) if (visible(e) && e.getBoundingClientRect().height > 100) marcar(e, 'lienzo', { peso: 2 })
  const zonas = [...raiz.querySelectorAll('[data-prueba^="zona-"]')].filter(visible)
  if (zonas.length) lista.push({ tipo: 'zonas', peso: 4, ids: zonas.map((z) => z.dataset.prueba) })
  return {
    acabada: Boolean(titular && visible(titular)),
    algo: [...raiz.querySelectorAll('*')].some(visible),
    firma: `${location.hash}|${raiz.innerText}|${raiz.querySelectorAll('*').length}`,
    lista,
  }
}, [[...NO_TOCAR], reescribir]).catch(() => ({ acabada: false, algo: true, firma: '', lista: [] })) // recargando: a la próxima

/** Un toque del mono en esa pestaña, con sus números al azar ya sacados. Devuelve qué ha hecho, para el registro. */
async function paso(pagina, opciones, [r1, r2, r3, r4]) {
  // Primero, lo que esté por escribir.
  const campo = opciones.findIndex((o) => o.tipo === 'campo')
  if (campo >= 0) {
    const o = opciones[campo]
    const texto = o.numero ? String(1 + Math.floor(r1 * 20)) : PALABRAS[Math.floor(r1 * PALABRAS.length)]
    await pagina.locator(`[data-mono="${campo}"]`).fill(o.max > 0 ? texto.slice(0, o.max) : texto, { timeout: 2000 }).catch(() => {})
    return `escribe «${texto}»`
  }
  const total = opciones.reduce((s, o) => s + (o.peso ?? 1), 0)
  if (!total) return null
  let r = r1 * total
  const i = opciones.findIndex((o) => (r -= o.peso ?? 1) < 0)
  const o = opciones[i]
  if (o.tipo === 'zonas') {
    const quien = o.ids.filter((_, k) => (r2 * (k + 3)) % 1 < 0.7)
    const tipo = r3 < 0.75 ? 'pointerdown' : 'pointerup'
    await pagina.evaluate(([t, ids]) => {
      for (const id of ids) {
        document.querySelector(`[data-prueba="${id}"]`)
          ?.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 100 + ids.indexOf(id), pointerType: 'touch' }))
      }
    }, [tipo, quien]).catch(() => {})
    return `${tipo} en ${quien.length} zonas`
  }
  const objetivo = pagina.locator(`[data-mono="${i}"]`)
  if (o.tipo === 'lienzo') {
    const caja = await objetivo.boundingBox().catch(() => null)
    if (!caja) return null
    const x = caja.x + caja.width * 0.2
    const y = caja.y + caja.height * (0.2 + r4 * 0.6)
    await pagina.mouse.move(x, y)
    await pagina.mouse.down()
    for (let k = 1; k <= 6; k++) await pagina.mouse.move(x + (caja.width * 0.6 * k) / 6, y + Math.sin(k) * 30)
    await pagina.mouse.up()
    return 'dibuja'
  }
  await objetivo.tap({ timeout: 2000 }).catch(() => {}) // si la pantalla ha cambiado entre medias, no pasa nada
  return `toca ${o.prueba}`
}

const acabada = (pagina) => pagina.locator('[data-prueba="titular"]').isVisible().catch(() => false)

/** Falla si la pestaña se ha quedado sin nada a la vista. */
async function noEnBlanco(pagina, donde) {
  const hay = () => pagina.evaluate(() => [...document.querySelectorAll('#app *')]
    .some((e) => e.getBoundingClientRect().width > 0 && e.checkVisibility?.()))
  if (await hay()) return
  await pagina.waitForTimeout(1500)
  if (!(await hay())) throw new Error(`Pantalla en blanco (${donde})`)
}

/** Antes de empezar: todos los contadores al mínimo (menos rondas, menos tiempo) y «Empezar». */
async function empezar(pagina) {
  await pagina.locator('[data-prueba="empezar"]').waitFor()
  for (const menos of await pagina.locator('[aria-label="Menos"]').all()) {
    for (let k = 0; k < 20 && await menos.isEnabled().catch(() => false); k++) await menos.tap()
  }
  await pagina.locator('[data-prueba="empezar"]').tap()
}

/**
 * Juega hasta que todas las pestañas enseñan la clasificación. En cada vuelta, un toque a la vez en cada pestaña que no
 * haya acabado. Si nada cambia, adelanta el reloj cada vez más: toda fase tiene un botón o un plazo que la cierra.
 */
async function jugar({ paginas, adelantar, azar, alPaso = async () => {}, limite }) {
  let quieto = 0
  let antes = ''
  const enBlanco = paginas.map(() => 0)
  const registro = []
  for (let vuelta = 1; vuelta <= limite; vuelta++) {
    // Parado un rato con algo escrito, puede que lo escrito no valga (en Pista única, la propia palabra): se escribe otra cosa.
    const reescribir = quieto % 4 === 3
    const fotos = await Promise.all(paginas.map((p) => mirar(p, reescribir)))
    if (fotos.every((f) => f.acabada)) return vuelta
    for (const [i, f] of fotos.entries()) {
      enBlanco[i] = f.algo ? 0 : enBlanco[i] + 1
      if (enBlanco[i] >= 3) throw new Error(`Pantalla en blanco (pestaña ${i + 1}, vuelta ${vuelta})`)
    }
    const ahora = fotos.map((f) => f.firma).join('¦')
    quieto = ahora === antes ? quieto + 1 : 0
    antes = ahora
    const tiradas = paginas.map(() => [azar(), azar(), azar(), azar()]) // antes de tocar: el orden no depende de quién acabe antes
    const hechos = await Promise.all(paginas.map((p, i) => (fotos[i].acabada ? null : paso(p, fotos[i].lista, tiradas[i]))))
    for (const [i, hecho] of hechos.entries()) if (hecho) registro.push(`${vuelta}.${i + 1} ${hecho}`)
    if (process.env.HUMO_TRAZA && vuelta % 10 === 0) {
      console.log(`  vuelta ${vuelta}, quieto ${quieto}: ${hechos.map((h) => h ?? '·').join(' | ')}\n    ${fotos[0].firma.replace(/\s+/g, ' ').slice(0, 300)}`)
    }
    await alPaso(vuelta)
    // Entre toque y toque pasa un rato, como en la vida: pasar la patata cada 0,4 s la dejaría siempre en su margen.
    await adelantar(quieto === 0 ? 1500 : Math.min(60_000, 1500 * 2 ** Math.min(quieto, 6)))
  }
  throw new Error(`La partida no acaba tras ${limite} vueltas. Últimos pasos:\n  ${registro.slice(-15).join('\n  ')}`)
}

/** Recarga una pestaña y comprueba que vuelve a la misma partida. */
async function recargar(pagina, quien) {
  if (await acabada(pagina)) return
  const ruta = await pagina.evaluate(() => location.hash)
  await pagina.reload()
  await pagina.waitForSelector('#app *', { state: 'attached' })
  await pagina.waitForFunction((r) => location.hash === r && document.querySelector('#app')?.innerText.trim(), ruta)
  for (const fuera of ['un-movil', 'editar-nombre', 'unirse', 'crear-sala']) {
    if (await pagina.locator(`[data-prueba="${fuera}"]`).isVisible()) throw new Error(`Al recargar (${quien}) sale «${fuera}» en vez de la partida`)
  }
  await noEnBlanco(pagina, `tras recargar (${quien})`)
}

for (const [k, { juego, modo, cual, n, nombre }] of casos.entries()) {
  const jugadores = grupo(niveles(n))
  const azar = azarCon(k + 21)
  const limite = 600 + 80 * n
  const foto = `todo-${juego.id}-${modo}-${cual}`

  if (modo === 'mesa') {
    await prueba(nombre, { jugadores, ruta: `#/juego/${juego.id}`, reloj: true }, async ({ pagina, adelantar }) => {
      await empezar(pagina)
      await jugar({
        paginas: [pagina], adelantar, azar, limite,
        alPaso: async (vuelta) => { if (vuelta === 12) await recargar(pagina, 'mesa') },
      })
      await captura(pagina, foto, CARPETA)
      if (cual === 'min') {
        await pagina.locator('[data-prueba="otra-partida"]').tap()
        await pagina.locator('[data-prueba="titular"]').waitFor({ state: 'detached' })
        await noEnBlanco(pagina, 'otra partida')
      } else {
        await pagina.locator('[data-prueba="otro-juego"]').tap()
        await pagina.locator(`[data-prueba="juego-${juego.id}"]`).waitFor()
      }
    })
  } else {
    await prueba(nombre, { sala: true, jugadores, juego: juego.id, reloj: true }, async ({ pagina, paginas, adelantar }) => {
      await empezar(pagina)
      await jugar({
        paginas, adelantar, azar, limite,
        alPaso: async (vuelta) => {
          if (vuelta === 10) await recargar(pagina, 'anfitrión')
          if (vuelta === 16 && paginas.length > 1) await recargar(paginas.at(-1), 'invitado')
        },
      })
      await captura(pagina, foto, CARPETA)
      if (paginas.length > 1) await captura(paginas.at(-1), `${foto}-invitado`, CARPETA)
      if (cual === 'min') {
        await pagina.locator('[data-prueba="otra-partida"]').tap()
        for (const p of paginas) await p.locator('[data-prueba="titular"]').waitFor({ state: 'detached', timeout: ESPERA * 2 })
      } else {
        await pagina.locator('[data-prueba="otro-juego"]').tap()
        await pagina.locator('[data-prueba="elegir-juego"]').waitFor()
        for (const p of paginas) await p.locator('[data-prueba="titular"]').waitFor({ state: 'detached', timeout: ESPERA * 2 })
      }
    })
  }
}

// Lo que no es de ningún juego: una pantalla que falla no deja la página en blanco.
if (filtros.every((f) => f === 'errores')) {
  const rota = { juego: 'patata', jugadores: grupo([4, 2, 1]), opciones: {}, estado: { fase: 'nada', cosas: null } }
  await prueba('Una partida guardada que ya no cuadra', { ruta: '#/partida', almacen: { partida: rota } }, async (app) => {
    const { pagina } = app
    await app.esperarTexto('Algo ha fallado y esta partida no puede seguir.')
    await captura(pagina, 'todo-partida-rota', CARPETA)
    await pagina.getByText('Volver al inicio').tap()
    await pagina.locator('[data-prueba="un-movil"]').waitFor()
    if (await pagina.evaluate(() => localStorage.getItem('ja.partida'))) throw new Error('La partida rota sigue guardada')
    app.errores.splice(0) // el fallo del motor sale por la consola, y tiene que salir
  })
  await prueba('Un enlace con un «%» suelto', { ruta: '#/sala/%ZZ' }, async ({ pagina }) => {
    await pagina.locator('[data-prueba="un-movil"]').waitFor()
  })
}
