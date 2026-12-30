// Cajitas: el tablero entero con tres jugadores, y el grande con seis en un móvil pequeño.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '32-cajitas'

async function llenar({ pagina, tocar }, alPaso = async () => {}) {
  await pagina.locator('.cj-raya').first().waitFor() // sin esto, a veces cuenta cero rayas
  const rayas = await pagina.locator('.cj-raya').evaluateAll((l) => l.map((e) => e.dataset.prueba))
  // Un orden revuelto pero siempre el mismo.
  const orden = rayas.map((r, i) => [(i * 7919) % 101, r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r)
  for (const [i, raya] of orden.entries()) {
    await tocar(raya)
    await pagina.locator(`[data-prueba="${raya}"].cj-puesta`).waitFor()
    await alPaso(i, orden.length)
  }
  await pagina.getByText('¡Tablero completo!').waitFor()
}

await prueba('Cajitas, tres jugadores', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/cajitas' }, async (app) => {
  const { pagina, tocar } = app
  await captura(pagina, '1-antesala', CARPETA)
  await tocar('empezar')
  await llenar(app, async (i, total) => {
    if (i === 5) {
      await pagina.reload()
      await pagina.locator('.cj-puesta').nth(5).waitFor()
    }
    if (i === Math.floor(total * 0.75)) await captura(pagina, '2-a-medias', CARPETA)
  })
  await captura(pagina, '3-completo', CARPETA)
  await tocar('seguir')
  await pagina.locator('[data-prueba="podio"]').waitFor()
  const puntos = await pagina.locator('[data-prueba="marcador"] li').evaluateAll((l) => l.map((e) => Number(e.dataset.puntos)))
  assert.equal(puntos.reduce((a, b) => a + b), 16)
})

await prueba('Cajitas, seis jugadores en un móvil pequeño',
  { jugadores: grupo([4, 1, 2, 3, 4, 2]), ruta: '#/juego/cajitas', ventana: { width: 320, height: 568 } }, async (app) => {
    await app.tocar('empezar')
    await llenar(app, async (i) => { if (i === 45) await captura(app.pagina, '4-grande-320', CARPETA) })
  })
