// A ojo: con un peque (contar dibujos y tocar números), con adultos (mezcla) y en una sala.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '35-ojo'
await Promise.all([
  prueba('A ojo con un peque', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/ojo', reloj: true }, async ({ pagina, tocar, adelantar, esperarTexto }) => {
    for (let i = 0; i < 5; i++) await tocar('preguntas-menos')
    await tocar('empezar')
    await captura(pagina, '1-pregunta', CARPETA)
    for (let r = 1; r <= 3; r++) {
      await tocar('empezar-pregunta')
      await pagina.locator('[data-prueba="nube"]').waitFor()
      if (r === 1) await captura(pagina, '2-mirar', CARPETA)
      await adelantar(6100)
      for (const n of [7, 9, 12]) {
        await tocar('cortina')
        await tocar(`n-${n}`)
        if (r === 1 && n === 9) await captura(pagina, '3-responder', CARPETA)
        await tocar('responder')
      }
      await pagina.locator('[data-prueba="solucion"]').waitFor()
      if (r === 1) await captura(pagina, '4-resultado', CARPETA)
      await tocar('seguir')
    }
    await esperarTexto(/¡Gana|¡Empate/)
  }),
  prueba('A ojo, adultos', { jugadores: grupo([4, 4]), ruta: '#/juego/ojo', reloj: true, ventana: { width: 320, height: 568 } }, async ({ pagina, tocar, adelantar }) => {
    await tocar('empezar')
    await tocar('empezar-pregunta')
    await pagina.locator('[data-prueba="nube"]').waitFor()
    await captura(pagina, '5-nube-adultos', CARPETA)
    await adelantar(4100)
    for (let r = 1; r <= 2; r++) {
      if (r === 2) {
        await captura(pagina, '6-dato', CARPETA)
        await tocar('empezar-pregunta')
      }
      for (const n of ['48', '1500']) {
        await tocar('cortina')
        await pagina.locator('[data-prueba="numero"]').fill(n)
        if (r === 2 && n === '1500') {
          await captura(pagina, '7-responder-dato', CARPETA)
          await pagina.reload()
          await tocar('cortina')
          await pagina.locator('[data-prueba="numero"]').fill(n)
        }
        await tocar('responder')
      }
      await pagina.locator('[data-prueba="solucion"]').waitFor()
      if (r === 2) await captura(pagina, '8-resultado-dato', CARPETA)
      await tocar('seguir')
    }
  }),
])
await prueba('A ojo en una sala', { sala: true, jugadores: grupo([4, 3, 4]), juego: 'ojo' }, async ({ pagina, paginas, tocarEn, de }) => {
  await tocarEn(0, 'tipo-datos')
  await tocarEn(0, 'empezar')
  for (const quien of ['Ana', 'Leo']) {
    await de(quien).locator('[data-prueba="numero"]').fill('1900')
    await tocarEn(quien, 'responder')
  }
  await de('Leo').getByText('Falta 1').waitFor()
  await captura(de('Leo'), '9-sala-espera', CARPETA)
  await tocarEn(0, 'forzar')
  for (const p of paginas) await p.locator('[data-prueba="solucion"]').waitFor()
  await captura(pagina, '10-sala-resultado', CARPETA)
})
