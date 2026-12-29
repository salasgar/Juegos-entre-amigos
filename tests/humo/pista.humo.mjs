// Pista única: una ronda en un móvil (con una pista que no vale y dos repetidas) y otra en una sala.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '38-pista'
await Promise.all([
  prueba('Pista única, en un móvil', { jugadores: grupo([4, 3, 2, 3]), ruta: '#/juego/pista' }, async ({ pagina, tocar, esperarTexto }) => {
    await tocar('vueltas-menos')
    await tocar('empezar')
    for (const [i, pista] of ['Zutano', 'yogur', 'yogures'].entries()) {
      await tocar('cortina')
      const palabra = await pagina.locator('[data-prueba="palabra"]').innerText()
      if (i === 0) {
        await pagina.locator('[data-prueba="pista"]').fill(palabra)
        await esperarTexto('No vale')
        await captura(pagina, '1-no-vale', CARPETA)
      }
      await pagina.locator('[data-prueba="pista"]').fill(pista)
      if (i === 1) await captura(pagina, '2-escribir', CARPETA)
      await tocar('escribir')
    }
    await esperarTexto('2 pistas borradas')
    await pagina.reload()
    await captura(pagina, '3-adivinar', CARPETA)
    await tocar('ver')
    await captura(pagina, '4-veredicto', CARPETA)
    await tocar('si')
    await pagina.locator('[data-prueba="reparto"]').waitFor()
    await captura(pagina, '5-resultado', CARPETA)
    await tocar('seguir')
    await pagina.locator('[data-prueba="cortina"]').waitFor()
  }),
  prueba('Pista única, en una sala', { sala: true, jugadores: grupo([4, 3, 2]), juego: 'pista' }, async ({ pagina, paginas, tocarEn, de }) => {
    await tocarEn(0, 'empezar')
    await pagina.getByText('Te toca adivinar').waitFor()
    await captura(pagina, '6-sala-adivina', CARPETA)
    for (const [quien, pista] of [['Leo', 'xilofón'], ['Maximiliano', 'quiosco']]) {
      await de(quien).locator('[data-prueba="pista"]').fill(pista)
      await tocarEn(quien, 'escribir')
    }
    for (const p of paginas) await p.getByText('quiosco').waitFor()
    await captura(de('Leo'), '7-sala-los-demas', CARPETA)
    await tocarEn(0, 'ver')
    await tocarEn(0, 'no')
    for (const p of paginas) await p.locator('[data-prueba="reparto"]').waitFor()
  }),
])
