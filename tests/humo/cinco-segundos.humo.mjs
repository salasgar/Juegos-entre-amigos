// Cinco Segundos: una partida entera con tres jugadores de niveles distintos, hasta la clasificación.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '01-nucleo'

await prueba('Cinco Segundos', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/cinco-segundos', reloj: true }, async (app) => {
  const { pagina, tocar, esperarTexto, adelantar } = app
  await captura(pagina, 'cs-1-antesala', CARPETA)
  await tocar('rondas-menos')
  await tocar('tiempo-fijo')
  await tocar('segundos-mas')
  await captura(pagina, 'cs-2-opciones', CARPETA)
  await tocar('tiempo-edad')
  await tocar('empezar')

  // Ana (adulta): se le acaba el tiempo, pero lo ha conseguido.
  await esperarTexto('Ana')
  await captura(pagina, 'cs-3-turno', CARPETA)
  await tocar('comenzar')
  await captura(pagina, 'cs-4-reto', CARPETA)
  await adelantar(5100)
  await captura(pagina, 'cs-5-veredicto', CARPETA)
  await tocar('si')

  // Leo (peque): se le lee la condición antes de empezar a contar, y luego la dice a tiempo.
  await esperarTexto('¡Punto para Ana!')
  await captura(pagina, 'cs-6-turno-peque', CARPETA)
  await tocar('comenzar')
  await esperarTexto('El tiempo empieza al acabar de leer')
  await captura(pagina, 'cs-7-lectura', CARPETA)
  await adelantar(300)
  await captura(pagina, 'cs-8-reto-peque', CARPETA)
  await adelantar(7500)
  await captura(pagina, 'cs-9-ultimos-segundos', CARPETA)
  await tocar('parar')
  await captura(pagina, 'cs-10-veredicto-peque', CARPETA)
  await tocar('si')

  // Maximiliano no lo consigue.
  await tocar('comenzar')
  await tocar('parar')
  await tocar('no')
  await captura(pagina, 'cs-11-segunda-ronda', CARPETA)

  // Segunda ronda: solo acierta Ana.
  for (const [quien, boton] of [['Ana', 'si'], ['Leo', 'no'], ['Maximiliano', 'no']]) {
    await pagina.locator('.texto-grande', { hasText: quien }).waitFor()
    await tocar('comenzar')
    if (quien === 'Leo') await tocar('ya-leido')
    await tocar('parar')
    await tocar(boton)
  }

  await esperarTexto('¡Gana Ana!')
  const puntos = await pagina.locator('[data-prueba="marcador"] li').evaluateAll((filas) => filas.map((f) => [f.dataset.nombre, f.dataset.puntos]))
  assert.deepEqual(puntos, [['Ana', '2'], ['Leo', '1'], ['Maximiliano', '0']])
  await captura(pagina, 'cs-12-resultado', CARPETA)
  await tocar('ir-marcador')
  await captura(pagina, 'velada', CARPETA)
})
