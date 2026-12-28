// En la frente: una partida entera con tres jugadores (con sensor sintético y con las zonas táctiles), y una segunda
// pasada con doce jugadores, permiso de iPhone simulado y el móvil ya en horizontal.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '05-frente'

/** Lee el móvil en la frente, apaisado, inclinado `g` grados hacia el techo. */
const inclinar = (pagina, g) => pagina.evaluate((g) => {
  const lectura = g > 0 ? { beta: 0, gamma: 90 - g } : { beta: 180, gamma: -90 - g }
  window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', lectura))
}, g === 0 ? 0.5 : g)

const palabra = (pagina) => pagina.locator('[data-prueba="palabra"]').innerText()

await prueba('En la frente', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/frente', reloj: true }, async (app) => {
  const { pagina, tocar, esperarTexto, adelantar } = app
  await captura(pagina, '1-antesala', CARPETA)
  await tocar('pistas-mezcla')
  await tocar('turnos-menos')
  await captura(pagina, '2-opciones', CARPETA)
  await tocar('empezar')

  await esperarTexto('Póntelo en la frente')
  await captura(pagina, '3-turno', CARPETA)

  // Ana juega con el sensor.
  await tocar('comenzar')
  await esperarTexto('¡a la frente!')
  await captura(pagina, '4-cuenta', CARPETA)
  await adelantar(3100)
  await pagina.locator('[data-prueba="palabra"]').waitFor()
  await captura(pagina, '5-carta', CARPETA)
  await inclinar(pagina, 0)
  const primera = await palabra(pagina)
  await inclinar(pagina, -55)
  await pagina.locator('[data-prueba="destello"]').waitFor()
  await captura(pagina, '6-destello-acierto', CARPETA)
  await adelantar(1000)
  assert.notEqual(await palabra(pagina), primera)
  await inclinar(pagina, -55) // sin volver a recto no cuenta
  await inclinar(pagina, 0)
  await inclinar(pagina, 55)
  await esperarTexto('↷ Paso')
  await adelantar(1000)
  await inclinar(pagina, 0)
  await adelantar(60_000)
  await esperarTexto('Ana: 1 acierto')
  await captura(pagina, '7-resumen', CARPETA)
  await tocar('seguir')

  // Leo (peque) con las zonas táctiles.
  await tocar('comenzar')
  await adelantar(3100)
  await pagina.locator('.fr-emoji').waitFor()
  await captura(pagina, '8-carta-peque', CARPETA)
  await tocar('acierto')
  await adelantar(700)
  await tocar('acierto')
  await adelantar(700)
  await tocar('paso')
  await adelantar(700)

  // Recargar a mitad de turno deja la misma carta, y en el resumen, el mismo resumen.
  const antes = await palabra(pagina)
  await pagina.reload()
  await pagina.locator('[data-prueba="palabra"]').waitFor()
  assert.equal(await palabra(pagina), antes)
  await adelantar(76_000)
  await esperarTexto('Leo: 2 aciertos')
  await pagina.reload()
  await esperarTexto('Leo: 2 aciertos')
  await captura(pagina, '9-resumen-peque', CARPETA)
  // La carta que estaba en pantalla al acabarse el tiempo sale sin contestar, y una carta se cambia tocándola.
  await pagina.locator('[data-prueba="sin-contestar"]').waitFor()
  await pagina.locator('[data-prueba="cambiar-acertadas"]').first().tap()
  await esperarTexto('Leo: 1 acierto')
  await pagina.locator('[data-prueba="cambiar-pasadas"]').first().tap()
  await esperarTexto('Leo: 2 aciertos')
  await captura(pagina, '9b-resumen-cambiado', CARPETA)
  await tocar('seguir')

  // Maximiliano, ninguno.
  await esperarTexto('Maximiliano')
  await pagina.reload()
  await esperarTexto('Maximiliano')
  await captura(pagina, '10-turno-largo', CARPETA)
  await tocar('comenzar')
  await adelantar(3100)
  await captura(pagina, '11-carta-nino', CARPETA)
  await adelantar(76_000)
  await esperarTexto('Ver la clasificación')
  await captura(pagina, '12-resumen-vacio', CARPETA)
  await tocar('seguir')

  await esperarTexto('¡Gana Leo!')
  await captura(pagina, '13-resultado', CARPETA)
})

await prueba('En la frente: doce jugadores, permiso del sensor y en horizontal', {
  jugadores: grupo([4, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4, 3]), ruta: '#/juego/frente', reloj: true, almacen: { ajustes: { voz: false, sonido: false } },
}, async (app) => {
  const { pagina, tocar, esperarTexto, adelantar } = app
  await pagina.evaluate(() => { DeviceOrientationEvent.requestPermission = async () => 'granted' })
  await pagina.setViewportSize({ width: 320, height: 568 })
  await tocar('empezar')
  await captura(pagina, '14-pequeno-sensor', CARPETA)
  await tocar('sensor')
  await esperarTexto('Inclina al suelo si aciertas')
  await tocar('comenzar')
  await adelantar(3100)
  await pagina.locator('[data-prueba="palabra"]').waitFor()
  await captura(pagina, '15-pequeno-carta', CARPETA)

  await pagina.setViewportSize({ width: 844, height: 390 })
  await adelantar(200)
  await captura(pagina, '16-horizontal', CARPETA)

  // La palabra más larga de cada nivel también cabe.
  for (const [ancho, alto] of [[844, 390], [320, 568]]) {
    await pagina.setViewportSize({ width: ancho, height: alto })
    for (let i = 0; i < 12; i++) {
      await tocar('paso')
      await adelantar(700)
      const desborda = await pagina.locator('.fr-carta').evaluate((c) => {
        const p = c.querySelector('p')
        return c.scrollHeight > c.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1
      })
      assert.equal(desborda, false, `«${await palabra(pagina)}» no cabe a ${ancho}×${alto}`)
    }
  }
  await pagina.setViewportSize({ width: 390, height: 844 })
  await adelantar(80_000)
  await esperarTexto('Ana: 0 aciertos')
  await captura(pagina, '17-resumen-largo', CARPETA)
})
