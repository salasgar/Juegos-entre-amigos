// Patata caliente: una partida entera con un peque, hasta la clasificación; y el máximo de jugadores.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '04-patata'

await prueba('Patata caliente', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/patata', reloj: true }, async (app) => {
  const { pagina, tocar, adelantar, esperarTexto } = app
  await captura(pagina, '1-antesala', CARPETA)
  await tocar('mecha-corta')
  for (let i = 0; i < 4; i++) await tocar('rondas-menos')
  await tocar('empezar')
  // Una voz más lenta que la de las pruebas, para poder ver la pantalla mientras se lee.
  await pagina.evaluate(() => { window.__pruebas.vozMs = 3000 })

  const fase = async () => {
    if (await pagina.locator('[data-prueba="siguiente"]').count()) return 'explosion'
    if (await pagina.locator('[data-prueba="encender"]').count()) return 'listos'
    return (await pagina.locator('[data-prueba="ya-leido"]').count()) ? 'lectura' : 'turno'
  }
  const vistas = new Set()
  const foto = async (nombre) => {
    if (vistas.has(nombre)) return
    vistas.add(nombre)
    await captura(pagina, nombre, CARPETA)
  }

  let pases = 0
  for (let ronda = 1; ronda <= 4; ronda++) {
    await pagina.locator('[data-prueba="encender"]').waitFor()
    await foto('2-listos')
    await tocar('encender')
    // Se pasa la bomba hasta que el peque la tenga alguna vez y luego se deja que explote.
    for (let i = 0; i < 3; i++) {
      await pagina.locator('[data-prueba="reto"]').waitFor()
      if ((await fase()) === 'lectura') {
        await foto('3-lectura')
        await adelantar(3500) // la voz acaba sola
        await pagina.locator('[data-prueba="paso"]').waitFor()
      }
      await foto('4-turno')
      if (await pagina.getByText('🔊').count()) await foto('5-turno-peque')
      await tocar('paso')
      pases++
      await adelantar(400)
    }
    // Hasta que acelere y, después, que explote.
    for (let t = 0; t < 120 && (await fase()) !== 'explosion'; t++) {
      if ((await pagina.locator('[data-prueba="bomba"][data-ritmo="rapido"]').count())) await foto('6-rapido')
      await adelantar(1000)
    }
    await esperarTexto('Le ha explotado a')
    await foto('7-explosion')
    if (ronda === 2 && !vistas.has('anulada')) {
      vistas.add('anulada')
      await tocar('anular')
      await esperarTexto('Se repite la ronda')
      await foto('8-repetida')
      ronda--
      continue
    }
    await tocar('siguiente')
  }
  await pagina.locator('[data-prueba="titular"]').waitFor()
  await foto('9-final')
  assert.ok(pases >= 12)
  assert.ok(vistas.has('3-lectura') && vistas.has('6-rapido'), [...vistas].join(' '))
})

await prueba('Patata caliente con 12, eliminación y recarga', {
  jugadores: grupo([3, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3, 4]), ruta: '#/juego/patata', reloj: true,
}, async ({ pagina, tocar, adelantar, esperarTexto }) => {
  await tocar('eliminacion')
  await captura(pagina, '10-antesala-eliminacion', CARPETA)
  await tocar('empezar')
  await captura(pagina, '11-listos-vidas', CARPETA)
  await tocar('encender')
  await captura(pagina, '12-turno-12', CARPETA)
  const reto = await pagina.locator('[data-prueba="reto"]').textContent()
  await pagina.reload()
  await pagina.locator('[data-prueba="reto"]').waitFor()
  assert.equal(await pagina.locator('[data-prueba="reto"]').textContent(), reto, 'al recargar, sigue donde estaba')
  await adelantar(95_000)
  await esperarTexto('Le ha explotado a')
  await captura(pagina, '13-explosion-12', CARPETA)
  await tocar('siguiente')
  await esperarTexto('Empieza')
})

// Pantalla pequeña, con los retos más largos a la vista.
await prueba('Patata caliente en 320×568', { jugadores: grupo([4, 4, 4]), ruta: '#/juego/patata' }, async ({ pagina, tocar }) => {
  await pagina.setViewportSize({ width: 320, height: 568 })
  await tocar('empezar')
  await captura(pagina, '14-pequena-listos', CARPETA)
  await tocar('encender')
  await captura(pagina, '15-pequena-turno', CARPETA)
})
