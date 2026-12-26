// La Cumbre: una partida en mesa y otra en una sala de cuatro, hasta la clasificación, con capturas.
import { captura, grupo, prueba } from './arnes.mjs'

const SALIDA = '07-cumbre'

/** La pregunta en pantalla y su respuesta buena, sacada del banco (el enunciado identifica la pregunta). */
const buenaDe = (pagina) => pagina.evaluate(async () => {
  const { BANCOS } = await import('./js/nucleo/preguntas.js')
  const enunciado = document.querySelector('.cu-pregunta').textContent.trim()
  const todas = Object.values(BANCOS).flatMap((b) => Object.values(b).flat())
  const buena = todas.find((q) => q.p === enunciado).o[0].replace(/^[^\p{L}\p{N}¿¡«]+/u, '')
  const botones = [...document.querySelectorAll('.cu-opcion')]
  return botones.findIndex((b) => !b.disabled && b.textContent.includes(buena))
})

/** Contesta bien o mal en esa pestaña. */
async function contestar(pagina, bien) {
  await pagina.locator('.cu-opcion:not([disabled])').first().waitFor()
  const buena = await buenaDe(pagina)
  let i = buena
  if (!bien) {
    for (i = 0; i < 4; i++) if (i !== buena && !(await pagina.locator(`[data-prueba="opcion-${i}"]`).isDisabled())) break
  }
  await pagina.locator(`[data-prueba="opcion-${i}"]`).tap()
}

const hay = async (pagina, cual) => (await pagina.locator(`[data-prueba="${cual}"]`).count()) > 0

await prueba('La Cumbre en un solo móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/cumbre', reloj: true },
  async ({ pagina, tocar, esperarTexto, adelantar }) => {
    await tocar('alturas-7')
    await captura(pagina, '0-antes', SALIDA)
    await tocar('empezar')
    await esperarTexto('Le toca a Ana')
    await captura(pagina, '1-montana', SALIDA)

    // Ana (adulta): usa Mitad, El grupo y acierta.
    await tocar('empezar-turno')
    await pagina.locator('[data-prueba="opcion-0"]').waitFor()
    await captura(pagina, '2-pregunta', SALIDA)
    await tocar('comodin-mitad')
    await captura(pagina, '3-mitad', SALIDA)
    await tocar('comodin-grupo')
    await captura(pagina, '4-grupo-mesa', SALIDA)
    await tocar('seguir-grupo')
    await contestar(pagina, true)
    await esperarTexto('¡Correcto!')
    await captura(pagina, '5-acierto', SALIDA)
    await tocar('siguiente')

    // Leo (peque): se le lee, y falla.
    await esperarTexto('Le toca a Leo')
    await pagina.evaluate(() => { window.__pruebas.vozMs = 20_000 }) // para ver la pantalla de la lectura
    await tocar('empezar-turno')
    await pagina.locator('[data-prueba="leido"]').waitFor()
    await captura(pagina, '6-peque-lectura', SALIDA)
    await tocar('leido')
    await pagina.evaluate(() => { window.__pruebas.vozMs = 150 })
    await pagina.locator('[data-prueba="cronometro"]').waitFor()
    await captura(pagina, '7-peque-pregunta', SALIDA)
    await contestar(pagina, false)
    await esperarTexto('No era esa')
    await captura(pagina, '8-fallo', SALIDA)
    await tocar('siguiente')

    // Maximiliano: se le acaba el tiempo.
    await tocar('empezar-turno')
    await pagina.locator('[data-prueba="comodin-cambio"]').tap()
    await adelantar(31_000)
    await esperarTexto('¡Se acabó el tiempo!')
    await captura(pagina, '9-tiempo', SALIDA)
    await tocar('siguiente')

    // Hasta el final: todos aciertan.
    for (let i = 0; i < 60 && !(await hay(pagina, 'clasificacion')); i++) {
      await tocar('empezar-turno')
      await pagina.locator('[data-prueba="cronometro"]').waitFor() // a los peques se les lee antes
      await contestar(pagina, true)
      await tocar('siguiente')
    }
    await captura(pagina, '10-cumbre', SALIDA)
    await tocar('clasificacion')
    await pagina.locator('[data-prueba="podio"]').waitFor()
    await captura(pagina, '11-clasificacion', SALIDA)
  })

await prueba('La Cumbre con ocho jugadores y 10 alturas (se ve en pantalla)', { jugadores: grupo([4, 1, 2, 3, 4, 2, 1, 3]), ruta: '#/juego/cumbre' },
  async ({ pagina, tocar, esperarTexto }) => {
    await tocar('alturas-10')
    await tocar('empezar')
    await esperarTexto('Le toca a Ana')
    await captura(pagina, '12-ocho', SALIDA)
    await pagina.setViewportSize({ width: 320, height: 568 })
    await captura(pagina, '13-ocho-pequeno', SALIDA)
    await tocar('empezar-turno')
    await pagina.locator('[data-prueba="opcion-0"]').waitFor()
    await captura(pagina, '14-pregunta-pequeno', SALIDA)
  })

await prueba('La Cumbre en una sala', { sala: true, jugadores: grupo([4, 1, 2, 3]), juego: 'cumbre' },
  async ({ pagina, paginas, tocarEn, de }) => {
    await tocarEn(0, 'alturas-7')
    await tocarEn(0, 'empezar')
    await de('Leo').getByText('Le toca a Ana').waitFor()
    await captura(de('Leo'), '20-sala-montana', SALIDA)

    await tocarEn('Ana', 'empezar-turno')
    for (const p of paginas) await p.locator('[data-prueba="opcion-0"]').waitFor()
    await captura(pagina, '21-sala-quien-responde', SALIDA)
    await captura(de('Hugo'), '22-sala-los-demas', SALIDA)
    await tocarEn('Ana', 'comodin-grupo')
    await de('Hugo').locator('[data-prueba="opcion-1"]:not([disabled])').tap()
    await de('Hugo').locator('[data-prueba="votado"]').waitFor()
    await captura(de('Hugo'), '23-sala-votando', SALIDA)
    await captura(pagina, '24-sala-espera-votos', SALIDA)
    await de('Leo').locator('[data-prueba="opcion-1"]').tap()
    await de('Maximiliano').locator('[data-prueba="opcion-2"]').tap()
    await pagina.locator('.cu-porcentaje').first().waitFor()
    await captura(pagina, '25-sala-porcentajes', SALIDA)
    await contestar(pagina, true)
    for (const p of paginas) await p.getByText('¡Correcto!').waitFor()
    await captura(de('Leo'), '26-sala-respuesta', SALIDA)
    await tocarEn(0, 'siguiente')

    // Turno de Leo: el anfitrión lo salta; el de Maximiliano sobrevive a una recarga.
    await de('Leo').getByText('¡Te toca!').waitFor()
    await captura(pagina, '27-sala-anfitrion-espera', SALIDA)
    await tocarEn(0, 'forzar')
    await tocarEn('Maximiliano', 'empezar-turno')
    await de('Maximiliano').locator('[data-prueba="opcion-0"]').waitFor()
    await de('Maximiliano').reload()
    await de('Maximiliano').locator('[data-prueba="opcion-0"]').waitFor()
    await contestar(de('Maximiliano'), false)
    await tocarEn(0, 'siguiente')

    for (let i = 0; i < 60 && !(await hay(pagina, 'clasificacion')); i++) {
      const nombre = (await pagina.locator('.cu-lista li.cu-activo').getAttribute('data-nombre'))
      const suya = de(nombre)
      await suya.locator('[data-prueba="empezar-turno"]').tap()
      await suya.locator('[data-prueba="cronometro"]').waitFor() // a los peques se les lee antes
      await contestar(suya, true)
      await tocarEn(0, 'siguiente')
      await pagina.locator('[data-prueba="montana"]').waitFor()
    }
    await tocarEn(0, 'clasificacion')
    for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
    await captura(de('Leo'), '28-sala-clasificacion', SALIDA)
  })
