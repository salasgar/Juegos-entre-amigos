// La plataforma: inicio, jugadores, catálogo, ajustes y una partida que sobrevive a una recarga.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '01-nucleo'

await prueba('Plataforma: del inicio al catálogo', {}, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  await captura(pagina, 'inicio', CARPETA)
  await tocar('un-movil')
  await captura(pagina, 'jugadores-vacio', CARPETA)

  for (const [nombre, edad] of [['Ana', '40'], ['Leo', '5'], ['Maximiliano', '9'], ['Abuela', '']]) {
    await pagina.locator('[data-prueba="nombre"]').fill(nombre)
    await pagina.locator('[data-prueba="edad"]').fill(edad)
    await tocar('anadir')
  }
  const niveles = () => pagina.locator('.grupo [data-prueba="nivel"]').allInnerTexts()
  const nombres = () => pagina.locator('.grupo li').evaluateAll((l) => l.map((x) => x.dataset.nombre))
  assert.deepEqual((await niveles()).map((t) => t.replace(/[^\p{L}]/gu, '')), ['Adultos', 'Peques', 'Niños', 'Adultos'])

  // Subir el nivel de Leo con un toque, y ponerlo el primero.
  await tocar('[data-nombre="Leo"] [data-prueba="nivel"]')
  assert.match((await niveles())[1], /Niños/)
  await tocar('[data-nombre="Leo"] [data-prueba="subir"]')
  assert.deepEqual(await nombres(), ['Leo', 'Ana', 'Maximiliano', 'Abuela'])
  await captura(pagina, 'jugadores', CARPETA)

  // Cambiar a la abuela y quitarla.
  await tocar('[data-nombre="Abuela"] [data-prueba="editar"]')
  await pagina.locator('[data-prueba="editar-nombre"]').fill('Abuela Pilar')
  await captura(pagina, 'editor', CARPETA)
  await tocar('hecho')
  assert.deepEqual((await nombres())[3], 'Abuela Pilar')
  await tocar('[data-nombre="Abuela Pilar"] [data-prueba="editar"]')
  await tocar('quitar')
  assert.equal((await nombres()).length, 3)

  await tocar('elegir-juego')
  await pagina.locator('[data-prueba="juego-cinco-segundos"]:enabled').waitFor()
  await pagina.waitForTimeout(400) // que acaben de comprobarse los demás
  await captura(pagina, 'catalogo', CARPETA)
  const tarjetas = await pagina.locator('.tarjeta-juego').evaluateAll((l) => l.map((x) => ({ id: x.dataset.prueba, motivo: x.dataset.motivo, no: x.disabled })))
  assert.equal(tarjetas.length, 13)
  for (const t of tarjetas) assert.equal(t.no, t.motivo !== '', `${t.id}: ${t.motivo}`)

  await tocar('juego-cinco-segundos')
  await esperarTexto('Cómo se juega')
})

await prueba('Plataforma: ajustes', { jugadores: grupo([4, 2]), ruta: '#/ajustes' }, async (app) => {
  const { pagina, tocar } = app
  await tocar('sonido')
  assert.equal(await pagina.locator('[data-prueba="sonido"]').getAttribute('aria-checked'), 'false')
  await tocar('tema-claro')
  assert.equal(await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(251, 247, 240)')
  await tocar('tema-oscuro')
  assert.equal(await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 18, 43)')
  await tocar('tema-auto')
  await captura(pagina, 'ajustes', CARPETA)
  await pagina.reload()
  assert.equal(await pagina.locator('[data-prueba="sonido"]').getAttribute('aria-checked'), 'false', 'se recuerda al recargar')
  await tocar('borrar-datos')
  await captura(pagina, 'confirmar', CARPETA)
  await tocar('confirmar-si')
  await tocar('un-movil')
  await app.esperarTexto('Añade a todos los que vais a jugar')
})

await prueba('Plataforma: recargar, salir y seguir a mitad de partida', { jugadores: grupo([4, 3]), ruta: '#/juego/cinco-segundos' }, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  await tocar('empezar')
  await tocar('comenzar')
  await tocar('parar')
  await tocar('si')
  await esperarTexto('¡Punto para Ana!')
  await pagina.reload()
  await esperarTexto('¡Punto para Ana!')
  await tocar('ayuda')
  await captura(pagina, 'ayuda', CARPETA)
  await tocar('cerrar-ayuda')
  await tocar('salir')
  await tocar('confirmar-si')
  await esperarTexto('Hay una partida a medias')
  await captura(pagina, 'inicio-con-partida', CARPETA)
  await tocar('seguir')
  await esperarTexto('¡Punto para Ana!')
  await tocar('salir')
  await tocar('confirmar-si')
  await tocar('descartar')
  await tocar('confirmar-si')
  await pagina.locator('[data-prueba="seguir"]').waitFor({ state: 'detached' })
})

await prueba('Plataforma: doce jugadores y pantalla pequeña', { jugadores: grupo([4, 1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3]), ruta: '#/jugadores' }, async (app) => {
  const { pagina, tocar } = app
  await captura(pagina, 'jugadores-12', CARPETA)
  await tocar('elegir-juego')
  await pagina.locator('[data-prueba="juego-cinco-segundos"]:enabled').waitFor()
  await tocar('juego-cinco-segundos')
  await tocar('empezar')
  await captura(pagina, 'cs-turno-12', CARPETA)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await captura(pagina, 'cs-turno-12-pequena', CARPETA)
  await pagina.goto(app.url + '#/')
  await captura(pagina, 'inicio-pequena', CARPETA)
})
