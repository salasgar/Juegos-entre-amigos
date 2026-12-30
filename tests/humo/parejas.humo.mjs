// Parejas: un fallo, una recarga y el tablero entero, mirando las cartas como lo haría cualquiera; y el tablero grande.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '31-parejas'

/** Juega con buena memoria: apunta lo que ve y, si conoce una pareja, la levanta. */
async function jugarConMemoria({ pagina, tocar, adelantar }, alPaso = async () => {}) {
  const vistas = new Map()
  const carta = (i) => pagina.locator(`[data-prueba="carta-${i}"]`)
  await pagina.locator('.pj-carta').first().waitFor() // sin esto, a veces cuenta cero cartas
  const total = await pagina.locator('.pj-carta').count()
  const abiertas = () => pagina.locator('.pj-abierta').count()
  const levantar = async (i) => {
    const antes = await abiertas()
    await carta(i).tap()
    await pagina.waitForFunction((n) => document.querySelectorAll('.pj-abierta').length > n, antes)
    vistas.set(i, await carta(i).innerText())
  }
  const quedan = new Set(Array.from({ length: total }, (_, i) => i))
  for (let vuelta = 0; quedan.size; vuelta++) {
    assert.ok(vuelta < 100, 'no acaba')
    const conocida = [...quedan].find((i) => vistas.has(i) && [...quedan].some((k) => k !== i && vistas.get(k) === vistas.get(i)))
    const a = conocida ?? [...quedan].find((i) => !vistas.has(i))
    await levantar(a)
    const b = [...quedan].find((k) => k !== a && vistas.get(k) === vistas.get(a)) ?? [...quedan].find((k) => k !== a && !vistas.has(k))
    await levantar(b)
    await alPaso(vuelta)
    if (vistas.get(a) === vistas.get(b)) { quedan.delete(a); quedan.delete(b) } else {
      await adelantar(1900)
      await pagina.locator(`[data-prueba="carta-${a}"]:not(.pj-abierta)`).waitFor()
    }
  }
  await tocar('seguir')
  await pagina.locator('[data-prueba="podio"], [data-prueba="titular"]').first().waitFor()
}

await prueba('Parejas, tres jugadores', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/parejas', reloj: true }, async (app) => {
  await captura(app.pagina, '1-antesala', CARPETA)
  await app.tocar('empezar')
  await app.esperarTexto('Le toca a')
  await jugarConMemoria(app, async (vuelta) => {
    if (vuelta === 0) await captura(app.pagina, '2-ver', CARPETA)
    if (vuelta === 8) {
      await app.pagina.reload()
      await app.pagina.locator('.pj-tablero').waitFor()
      await captura(app.pagina, '3-a-medias', CARPETA)
    }
  })
  await captura(app.pagina, '4-final', CARPETA)
})

await prueba('Parejas, seis jugadores, tablero grande y difícil en un móvil pequeño',
  { jugadores: grupo([4, 1, 2, 3, 4, 2]), ruta: '#/juego/parejas', reloj: true, ventana: { width: 320, height: 568 } }, async (app) => {
    for (let i = 0; i < 4; i++) await app.pagina.locator('[data-prueba="parejas-mas"]').tap({ timeout: 500 }).catch(() => {})
    await app.tocar('tema-dificil')
    await app.tocar('empezar')
    await app.esperarTexto('Le toca a')
    await jugarConMemoria(app, async (vuelta) => { if (vuelta === 9) await captura(app.pagina, '5-grande-320', CARPETA) })
  })
