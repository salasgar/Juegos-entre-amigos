// ¡A buscar!: una partida con un peque (llegadas, tiempo agotado y recarga) y otra con doce en el parque.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '33-buscar'

await prueba('¡A buscar!, en casa y con un peque', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/buscar', reloj: true }, async (app) => {
  const { pagina, tocar, adelantar, esperarTexto } = app
  await captura(pagina, '1-antesala', CARPETA)
  for (let i = 0; i < 4; i++) await tocar('rondas-menos')
  await tocar('empezar')
  await captura(pagina, '2-listos', CARPETA)
  await tocar('ya')
  await pagina.locator('[data-prueba="cosa"]').waitFor()
  await tocar('jugador-j3')
  await tocar('jugador-j2')
  await captura(pagina, '3-buscando', CARPETA)
  await pagina.reload()
  await esperarTexto('1.º Maximiliano')
  await tocar('jugador-j1')
  await tocar('parar')
  await esperarTexto('¡Primer puesto para Maximiliano!')
  await captura(pagina, '4-recuento', CARPETA)
  await tocar('seguir')
  await tocar('ya')
  await pagina.locator('[data-prueba="cosa"]').waitFor()
  await adelantar(91_000)
  await esperarTexto('no ha llegado nadie')
  await tocar('seguir')
  await pagina.locator('[data-prueba="podio"]').waitFor()
  const puntos = await pagina.locator('[data-prueba="marcador"] li').evaluateAll((l) => Object.fromEntries(l.map((e) => [e.dataset.nombre, Number(e.dataset.puntos)])))
  assert.deepEqual(puntos, { Maximiliano: 3, Leo: 2, Ana: 1 })
})

await prueba('¡A buscar!, doce en el parque', { jugadores: grupo([4, 3, 2, 2, 3, 4, 2, 3, 4, 2, 3, 4]), ruta: '#/juego/buscar', reloj: true }, async ({ pagina, tocar }) => {
  await tocar('sitio-parque')
  await tocar('empezar')
  await tocar('ya')
  for (const i of [3, 7, 12]) await tocar(`jugador-j${i}`)
  await captura(pagina, '5-doce', CARPETA)
  await tocar('parar')
  await captura(pagina, '6-doce-recuento', CARPETA)
})
