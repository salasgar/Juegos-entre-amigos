// ¿Qué prefieres?: una vuelta en un móvil con un peque, y una sala.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '36-prefieres'
await Promise.all([
  prueba('¿Qué prefieres? en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/prefieres' }, async ({ pagina, tocar }) => {
    await tocar('vueltas-menos')
    await tocar('vueltas-menos')
    await tocar('empezar')
    for (let r = 1; r <= 3; r++) {
      await tocar('cortina')
      await tocar('otra')
      if (r === 2) await captura(pagina, '1-elegir', CARPETA)
      await tocar('opcion-1')
      await pagina.locator('[data-prueba="ver"]').waitFor()
      if (r === 1) {
        await pagina.reload()
        await captura(pagina, '2-adivinar', CARPETA)
      }
      await tocar('ver')
      await tocar(r === 3 ? 'jugador-j1' : 'jugador-j3')
      if (r === 1) await captura(pagina, '3-apuntar', CARPETA)
      await tocar('aciertan')
      await pagina.locator('p[data-prueba="aciertan"]').waitFor()
      if (r === 1) await captura(pagina, '4-resultado', CARPETA)
      await tocar('seguir')
    }
    await pagina.locator('[data-prueba="podio"]').waitFor()
  }),
  prueba('¿Qué prefieres? en una sala', { sala: true, jugadores: grupo([4, 3, 4]), juego: 'prefieres' }, async ({ pagina, paginas, tocarEn, de }) => {
    await tocarEn(0, 'empezar')
    await de('Leo').getByText('¿Qué crees que prefiere Ana?').waitFor()
    await captura(de('Leo'), '5-sala-apostar', CARPETA)
    await captura(pagina, '6-sala-elegir', CARPETA)
    await tocarEn('Leo', 'opcion-0')
    await de('Leo').getByText('Faltan 2').waitFor()
    await captura(de('Leo'), '7-sala-espera', CARPETA)
    await tocarEn(0, 'opcion-0')
    await tocarEn('Maximiliano', 'opcion-1')
    for (const p of paginas) await p.getByText('para Leo').waitFor()
  }),
])
