// La Cifra: una partida en un solo móvil, otra en una sala con cuatro pestañas, y las soluciones con diez jugadores.
import assert from 'node:assert/strict'
import { POR_NIVEL, resolver } from '../../js/juegos/cifra/motor.js'
import { captura, grupo, prueba, revisarDesborde } from './arnes.mjs'

const CARPETA = '14-cifra'
const tocar = (p, cual) => p.locator(`[data-prueba="${cual}"]`).first().tap()

async function leerReto(p, nivel) {
  const objetivo = Number(await p.locator('[data-prueba="objetivo"]').innerText())
  const fichas = await p.locator('[data-prueba^="ficha-"]').evaluateAll((l) => l.map((f) => Number(f.dataset.valor)))
  assert.ok(objetivo >= POR_NIVEL[nivel].min && objetivo <= POR_NIVEL[nivel].max)
  return { objetivo, fichas }
}

/** Resuelve el reto tocando la pantalla. `medio` se llama con la primera cuenta hecha. */
async function clavar(p, nivel, medio) {
  const { objetivo, fichas } = await leerReto(p, nivel)
  if (nivel === 1) {
    const n = fichas.length
    const sirven = Array.from({ length: 1 << n }, (_, m) => fichas.map((_, i) => i).filter((i) => m & (1 << i)))
      .find((ids) => ids.reduce((s, i) => s + fichas[i], 0) === objetivo)
    for (const [k, i] of sirven.entries()) {
      await tocar(p, `ficha-${i}`)
      if (k === 0) await medio?.()
    }
    return objetivo
  }
  const pasos = resolver(fichas, objetivo, POR_NIVEL[nivel].operaciones)
  for (const [k, { a, op, b }] of pasos.entries()) {
    await tocar(p, `ficha-${a}`)
    await tocar(p, `op-${op}`)
    await tocar(p, `ficha-${b}`)
    if (k === 0 && pasos.length > 1) await medio?.()
  }
  return objetivo
}

await prueba('La Cifra en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/cifra', reloj: true }, async ({ pagina, adelantar }) => {
  pagina.context().setDefaultTimeout(30_000) // con la máquina cargada, un toque puede tardar
  const nombres = ['Ana', 'Leo', 'Maximiliano']
  await tocar(pagina, 'rondas-menos')
  await tocar(pagina, 'rondas-menos')
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  await tocar(pagina, 'empezar')
  await pagina.getByText('Te toca, Ana').waitFor()
  await captura(pagina, 'mesa-2-preparar', CARPETA)

  // Ana (adultos) lo clava; a medias se recarga la página y las cuentas siguen.
  await tocar(pagina, 'comenzar')
  await captura(pagina, 'mesa-3-reto-adultos', CARPETA)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await revisarDesborde(pagina, 'reto en un móvil pequeño')
  await captura(pagina, 'mesa-3b-pequeno', CARPETA)
  await pagina.setViewportSize({ width: 390, height: 844 })
  const objetivoAna = await clavar(pagina, 4, async () => {
    await captura(pagina, 'mesa-4-una-cuenta', CARPETA)
    const antes = await pagina.locator('.cf-cuentas li').count()
    await pagina.reload()
    await pagina.locator('[data-prueba="objetivo"]').waitFor()
    assert.equal(await pagina.locator('.cf-cuentas li').count(), antes)
  })
  assert.match(await pagina.locator('[data-prueba="anterior"]').innerText(), new RegExp(`Ana: ¡Clavado! ${objetivoAna}`))
  await captura(pagina, 'mesa-5-preparar-con-anterior', CARPETA)

  // Leo (peques) suma.
  await tocar(pagina, 'comenzar')
  await captura(pagina, 'mesa-6-peques', CARPETA)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await captura(pagina, 'mesa-6b-peques-pequeno', CARPETA)
  await pagina.setViewportSize({ width: 390, height: 844 })
  await clavar(pagina, 1, () => captura(pagina, 'mesa-7-peques-sumando', CARPETA))
  await pagina.getByText('Te toca, Maximiliano').waitFor()

  // Maximiliano: una resta imposible, deshacer, empezar de nuevo y plantarse.
  await tocar(pagina, 'comenzar')
  const { fichas } = await leerReto(pagina, 2)
  const orden = fichas.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
  await tocar(pagina, `ficha-${orden[0]}`)
  await tocar(pagina, 'op--')
  await tocar(pagina, `ficha-${orden[1]}`)
  await pagina.locator('[data-prueba="error"]').waitFor()
  await captura(pagina, 'mesa-8-resta-imposible', CARPETA)
  await tocar(pagina, 'op-+')
  await tocar(pagina, `ficha-${orden[1]}`)
  assert.equal(await pagina.locator('[data-prueba^="ficha-"]').count(), 3)
  await tocar(pagina, 'deshacer')
  assert.equal(await pagina.locator('[data-prueba^="ficha-"]').count(), 4)
  await tocar(pagina, `ficha-${orden[0]}`)
  await tocar(pagina, 'op-+')
  await tocar(pagina, `ficha-${orden[1]}`)
  await tocar(pagina, 'de-nuevo')
  assert.equal(await pagina.locator('[data-prueba^="ficha-"]').count(), 4)
  await tocar(pagina, 'plantarse')
  await pagina.getByText('Una solución').first().waitFor()
  await captura(pagina, 'mesa-9-soluciones', CARPETA)
  assert.equal(await pagina.locator('.cf-resultado').count(), 3)
  await tocar(pagina, 'siguiente')

  // Segunda ronda: a todos se les acaba el tiempo. Tercera: todos se plantan.
  for (const nombre of nombres) {
    await pagina.getByText(`Te toca, ${nombre}`).waitFor()
    await tocar(pagina, 'comenzar')
    await pagina.locator('[data-prueba="objetivo"]').waitFor()
    await adelantar(91_000)
  }
  await tocar(pagina, 'siguiente')
  for (const nombre of nombres) {
    await pagina.getByText(`Te toca, ${nombre}`).waitFor()
    await tocar(pagina, 'comenzar')
    await tocar(pagina, 'plantarse')
  }
  await tocar(pagina, 'siguiente')
  await pagina.locator('[data-prueba="podio"]').waitFor()
  await captura(pagina, 'mesa-10-final', CARPETA)
})

await prueba('La Cifra en una sala', { sala: true, jugadores: grupo([4, 1, 2, 3]), juego: 'cifra', reloj: true }, async (app) => {
  const { pagina, paginas, tocarEn, de, adelantar } = app
  pagina.context().setDefaultTimeout(30_000)
  const niveles = { Ana: 4, Leo: 1, Maximiliano: 2, Hugo: 3 }
  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'empezar')
  for (const p of paginas) await p.locator('[data-prueba="objetivo"]').waitFor()

  // Ronda 1: todos lo clavan. Antes, Hugo recarga a medias.
  await captura(pagina, 'sala-1-anfitriona', CARPETA)
  await captura(de('Leo'), 'sala-2-peque', CARPETA)
  await clavar(de('Hugo'), 3, async () => {
    await de('Hugo').locator('.cf-cuentas li').first().waitFor()
    await captura(de('Hugo'), 'sala-3-jovenes', CARPETA)
    await de('Hugo').waitForTimeout(500) // que las cuentas lleguen a la anfitriona
    await de('Hugo').reload()
    await de('Hugo').locator('.cf-cuentas li').first().waitFor()
  })
  await de('Hugo').locator('[data-prueba="tuyo"]').waitFor()
  await captura(de('Hugo'), 'sala-4-esperando', CARPETA)
  for (const nombre of ['Leo', 'Maximiliano', 'Ana']) await clavar(de(nombre), niveles[nombre])
  for (const p of paginas) await p.getByText('Una solución').first().waitFor()
  await captura(de('Leo'), 'sala-5-soluciones', CARPETA)
  await tocarEn(0, 'siguiente')

  // Ronda 2: la anfitriona se planta y no espera a los demás.
  await tocarEn(0, 'plantarse')
  await captura(pagina, 'sala-6-esperando-anfitriona', CARPETA)
  await tocarEn(0, 'forzar')
  for (const p of paginas) await p.getByText('Una solución').first().waitFor()
  await tocarEn(0, 'siguiente')

  // Ronda 3: se acaban los tiempos.
  for (const p of paginas) await p.locator('[data-prueba="objetivo"]').waitFor()
  await adelantar(92_000)
  for (const p of paginas) await p.getByText('Una solución').first().waitFor()
  await tocarEn(0, 'siguiente')
  for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
})

await prueba('La Cifra con diez jugadores', { jugadores: grupo([4, 3, 2, 1, 4, 3, 2, 1, 4, 3]), ruta: '#/juego/cifra' }, async ({ pagina }) => {
  pagina.context().setDefaultTimeout(30_000)
  await tocar(pagina, 'empezar')
  for (let i = 0; i < 10; i++) {
    await tocar(pagina, 'comenzar')
    await tocar(pagina, 'plantarse')
  }
  await pagina.getByText('Una solución').first().waitFor()
  assert.equal(await pagina.locator('.cf-resultado').count(), 10)
  await captura(pagina, 'diez-soluciones', CARPETA)
  await pagina.locator('.cf-resultado').last().scrollIntoViewIfNeeded()
  await captura(pagina, 'diez-soluciones-abajo', CARPETA)
})
