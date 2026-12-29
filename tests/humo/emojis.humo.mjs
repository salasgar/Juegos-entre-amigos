// Dilo con emojis: una vuelta en un móvil y una ronda en una sala.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '39-emojis'
const componer = async (pagina, emojis) => { for (const e of emojis) await pagina.locator(`[data-emoji="${e}"]`).tap() }

await Promise.all([
  prueba('Dilo con emojis, en un móvil', { jugadores: grupo([4, 3, 2]), ruta: '#/juego/emojis' }, async ({ pagina, tocar }) => {
    await tocar('vueltas-menos')
    await tocar('empezar')
    for (let r = 1; r <= 3; r++) {
      await tocar('cortina')
      await componer(pagina, ['👧', '🐺', '👵', '🏠'])
      if (r === 1) {
        await pagina.locator('[data-prueba="huecos"] button').nth(1).tap() // quitar uno
        await componer(pagina, ['❗', '🔥', '🌳'])
        await captura(pagina, '1-componer', CARPETA)
      }
      await tocar('enviar')
      await pagina.locator('[data-prueba="nadie"]').waitFor()
      if (r === 1) {
        await pagina.reload()
        await captura(pagina, '2-adivinar', CARPETA)
      }
      if (r === 3) await tocar('nadie')
      else await pagina.locator('.selector-jugador button').first().tap()
      await pagina.locator('[data-prueba="reparto"]').waitFor()
      if (r === 1) await captura(pagina, '3-resultado', CARPETA)
      await tocar('seguir')
    }
    await pagina.locator('[data-prueba="podio"]').waitFor()
  }),
  prueba('Dilo con emojis, en una sala', { sala: true, jugadores: grupo([4, 4, 4]), juego: 'emojis' }, async ({ pagina, paginas, tocarEn, de }) => {
    await tocarEn(0, 'empezar')
    await de('Leo').getByText('está buscando emojis').waitFor()
    await captura(de('Leo'), '4-sala-espera', CARPETA)
    await componer(pagina, ['🐱', '🌙', '❓'])
    await tocarEn(0, 'enviar')
    await de('Leo').locator('[data-prueba="opcion-5"]').waitFor()
    await captura(de('Leo'), '5-sala-adivinar', CARPETA)
    await tocarEn('Leo', 'opcion-0')
    await tocarEn('Maximiliano', 'opcion-1')
    for (const p of paginas) await p.locator('[data-prueba="reparto"]').waitFor()
  }),
])
