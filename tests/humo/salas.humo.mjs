// Las salas: crear, unirse, llegar tarde, quedarse sin conexión, quitar a alguien, salir, volver y cerrar.
import assert from 'node:assert/strict'
import { abrir, captura, grupo, prueba, rellenarPerfil, tocar } from './arnes.mjs'

const CARPETA = '02-salas'
const presentes = (pagina) => pagina.locator('[data-prueba="presentes"] li').evaluateAll((l) => l.map((x) => x.dataset.nombre))

await prueba('Salas: crear, unirse con el código y perfiles repetidos', { ruta: '?local#/', pestanas: 3, uids: ['j1', 'j2', 'j3'] }, async (app) => {
  const { paginas: [ana, leo, tarde], url } = app
  await tocar(ana, 'crear-sala')
  await captura(ana, 'sala-1-perfil', CARPETA)
  await rellenarPerfil(ana, { nombre: 'Ana', edad: 40, emoji: '🦊' })
  const codigo = await ana.locator('[data-prueba="codigo-sala"]').innerText()
  assert.match(codigo, /^[BCDFGHJKLMNPRSTVWXZ]{4}$/)
  await captura(ana, 'sala-2-vestibulo-sola', CARPETA)

  await tocar(leo, 'unirse')
  await leo.locator('[data-prueba="codigo"]').fill('bbbb')
  if (codigo !== 'BBBB') {
    await tocar(leo, 'seguir-codigo')
    await leo.getByText('No hay ninguna sala con el código «BBBB»').waitFor()
    await captura(leo, 'sala-3-no-existe', CARPETA)
    await tocar(leo, 'mensaje-boton')
  }
  await leo.locator('[data-prueba="codigo"]').fill(` ${codigo.toLowerCase()}`)
  await captura(leo, 'sala-3-codigo', CARPETA)
  await tocar(leo, 'seguir-codigo')
  await rellenarPerfil(leo, { nombre: 'Ana', edad: 5, emoji: '🦊' })
  await ana.locator('[data-prueba="presentes"] [data-nombre="Ana 2"]').waitFor() // dos Anas no se distinguirían
  assert.deepEqual(await presentes(leo), ['Ana', 'Ana 2'])

  // Cambia de nombre desde el vestíbulo.
  await tocar(leo, 'mi-ficha')
  await leo.locator('[data-prueba="editar-nombre"]').fill('Leo')
  await tocar(leo, 'hecho')
  await ana.locator('[data-prueba="presentes"] [data-nombre="Leo"]').waitFor()

  await tocar(ana, 'elegir-juego')
  await ana.locator('[data-prueba="juego-impostor"]').waitFor()
  await ana.waitForTimeout(400) // que acaben de comprobarse los demás
  await captura(ana, 'sala-3-catalogo', CARPETA)
  assert.equal(await ana.locator('[data-prueba="juego-cinco-segundos"]').isVisible(), false, 'los de un solo móvil no salen')
  await tocar(ana, 'salir')

  // La tercera entra por el enlace, y la anfitriona la quita.
  await tarde.goto(`${url}?local#/sala/${codigo.toLowerCase()}`)
  await rellenarPerfil(tarde, { nombre: 'Vera', edad: '' })
  await ana.locator('[data-prueba="su-ficha"]', { hasText: 'Vera' }).tap()
  await tocar(ana, 'confirmar-si')
  await tarde.getByText('Ya no estás en la sala').waitFor()
  assert.deepEqual(await presentes(ana), ['Ana', 'Leo'])
  await tocar(tarde, 'mensaje-inicio')

  // Leo sale y vuelve; Ana cierra la sala.
  await tocar(leo, 'salir')
  await tocar(leo, 'confirmar-si')
  await leo.locator('[data-prueba="un-movil"]').waitFor()
  await ana.locator('[data-prueba="presentes"] li:nth-child(2)').waitFor({ state: 'detached' })
  await leo.goto(`${url}?local#/sala/${codigo}`)
  await rellenarPerfil(leo, { nombre: 'Leo', edad: 5 })
  await ana.locator('[data-prueba="presentes"] li:nth-child(2)').waitFor()
  await tocar(ana, 'salir')
  await captura(ana, 'sala-3-cerrar', CARPETA)
  await tocar(ana, 'confirmar-si')
  await leo.getByText('La sala se ha cerrado').waitFor()
  await ana.locator('[data-prueba="un-movil"]').waitFor()
  assert.equal(await ana.locator('[data-prueba="volver-sala"]').count(), 0)
})

await prueba('Salas: conexión perdida, salir y volver, llegar tarde', { sala: true, jugadores: grupo([4, 2, 3, 4]), juego: 'impostor' }, async (app) => {
  const { paginas: [ana, leo, max, hugo], url, codigo } = app
  // Hugo no juega esta: se va antes de empezar y llega cuando ya ha empezado.
  await tocar(hugo, 'salir')
  await tocar(hugo, 'confirmar-si')
  await ana.locator('[data-prueba="presentes"] li:nth-child(4)').waitFor({ state: 'detached' })
  await tocar(ana, 'empezar')
  await leo.locator('[data-prueba="listo"]').waitFor()
  await hugo.goto(`${url}?local#/sala/${codigo}`)
  await hugo.getByText('Entrarás cuando se elija otro juego').waitFor()
  await rellenarPerfil(hugo, { nombre: 'Hugo', edad: 40 })
  await hugo.getByText('Hay una partida en marcha').waitFor()
  await captura(hugo, 'sala-16-llega-tarde', CARPETA)

  // Leo se queda sin conexión: lo ve él, y al volver sigue en su sitio.
  await leo.evaluate(() => window.dispatchEvent(new Event('offline')))
  await leo.locator('[data-prueba="sin-conexion"]').waitFor()
  await captura(leo, 'sala-17-sin-conexion', CARPETA)
  await leo.evaluate(() => window.dispatchEvent(new Event('online')))
  await leo.locator('[data-prueba="sin-conexion"]').waitFor({ state: 'detached' })

  // La anfitriona desaparece: los demás se enteran, y cuando vuelve desde el inicio la partida sigue.
  await ana.goto(`${url}?local#/`)
  await max.getByText('Ana lleva la partida y se ha quedado sin conexión').waitFor()
  await captura(ana, 'sala-18-volver-desde-el-inicio', CARPETA)
  await tocar(ana, 'volver-sala')
  await max.locator('[data-prueba="sin-conexion"]').waitFor({ state: 'detached' })
  await ana.locator('[data-prueba="palabra"]').waitFor()

  // Leo sale a mitad de partida y vuelve a su sitio.
  await tocar(leo, 'salir')
  await tocar(leo, 'confirmar-si')
  await tocar(leo, 'volver-sala')
  await leo.locator('[data-prueba="palabra"]').waitFor()

  // La anfitriona corta la partida, y Hugo entra solo.
  await tocar(ana, 'salir')
  await captura(ana, 'sala-19-dejar-la-partida', CARPETA)
  await tocar(ana, 'terminar-partida')
  await hugo.locator('[data-prueba="presentes"] [data-nombre="Hugo"]').waitFor()
  assert.equal((await presentes(ana)).length, 4)
})

await prueba('Salas: doce jugadores y pantalla pequeña', { sala: true, jugadores: grupo([4, 1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3]), juego: 'impostor' }, async (app) => {
  const { paginas: [ana], paginas } = app
  await captura(ana, 'sala-20-doce', CARPETA)
  await ana.setViewportSize({ width: 320, height: 568 })
  await captura(ana, 'sala-21-doce-pequena', CARPETA)
  await tocar(ana, 'empezar')
  await captura(ana, 'sala-22-doce-palabra-pequena', CARPETA)
  await ana.locator('[data-prueba="palabra"]').dispatchEvent('pointerdown')
  await ana.locator('[data-prueba="palabra"]').dispatchEvent('pointerup')
  await tocar(ana, 'listo')
  await captura(ana, 'sala-23-doce-espera-pequena', CARPETA)
  await tocar(ana, 'forzar')
  await captura(ana, 'sala-24-doce-pistas-pequena', CARPETA)
  await tocar(ana, 'seguir')
  await tocar(ana, 'seguir')
  await captura(ana, 'sala-25-doce-voto-pequena', CARPETA)
  for (const [i, pagina] of paginas.entries()) {
    await tocar(pagina, `jugador-j${(i % 3) + 1}`)
    await tocar(pagina, 'votar')
  }
  await ana.locator('[data-prueba="impostor"]').waitFor()
  await captura(ana, 'sala-26-doce-resultado-pequena', CARPETA)
})

// En la web, mientras no haya Firebase, las salas salen desactivadas.
const app = await abrir({})
await app.contexto.route('http://juegos.invalid/**', async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace('http://juegos.invalid/', app.url) }) }))
await app.pagina.goto('http://juegos.invalid/')
const configurado = await app.pagina.evaluate(async () => (await import('./js/red/firebase-config.js')).default !== null)
if (!configurado && !(await app.pagina.locator('[data-prueba="crear-sala"]').isDisabled())) {
  console.error('✖ Sin Firebase, «Crear sala» tendría que salir desactivado')
  process.exitCode = 1
}
await app.cerrar()
