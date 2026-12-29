// En la misma onda: una vuelta en un móvil con un peque, y una sala de cuatro.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '34-onda'
const mover = (pagina, valor) => pagina.locator('[data-prueba="mando"]').evaluate((e, v) => {
  e.value = v
  e.dispatchEvent(new Event('input', { bubbles: true }))
}, valor)

await prueba('En la misma onda, en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/onda' }, async ({ pagina, tocar, esperarTexto }) => {
  await tocar('vueltas-menos')
  await captura(pagina, '1-antesala', CARPETA)
  await tocar('empezar')
  for (let r = 1; r <= 3; r++) {
    await tocar('cortina')
    await esperarTexto('Te toca guiar')
    const punto = Number(await pagina.locator('[data-prueba="punto"]').getAttribute('data-valor'))
    if (r === 1) await captura(pagina, '2-pista', CARPETA)
    await tocar('lista')
    for (let i = 0; i < 2; i++) {
      await esperarTexto('Te toca, ')
      await mover(pagina, i ? Math.min(100, punto + 9) : punto)
      if (r === 1 && i) await captura(pagina, '3-marcar', CARPETA)
      await tocar('marcar')
    }
    await pagina.locator('[data-prueba="ganan"]').waitFor()
    if (r === 1) {
      await pagina.reload()
      await pagina.locator('[data-prueba="ganan"]').waitFor()
      await captura(pagina, '4-resultado', CARPETA)
    }
    await tocar('seguir')
  }
  await pagina.locator('[data-prueba="podio"]').waitFor()
})

await prueba('En la misma onda, en una sala', { sala: true, jugadores: grupo([4, 3, 4, 3]), juego: 'onda' }, async ({ pagina, paginas, tocarEn, enTodas, de }) => {
  await tocarEn(0, 'empezar')
  await de('Leo').getByText('está pensando una pista').waitFor()
  await captura(de('Leo'), '5-sala-espera-pista', CARPETA)
  await tocarEn(0, 'lista')
  await enTodas(async (p, { nombre }) => {
    if (nombre === 'Ana' || nombre === 'Hugo') return
    await mover(p, nombre === 'Leo' ? 30 : 33)
    await p.locator('[data-prueba="marcar"]').tap()
  })
  await de('Leo').getByText('Falta 1').waitFor()
  await captura(de('Leo'), '6-sala-espera', CARPETA)
  await tocarEn(0, 'forzar')
  for (const p of paginas) await p.locator('[data-prueba="ganan"]').waitFor()
  await captura(pagina, '7-sala-resultado', CARPETA)
})
