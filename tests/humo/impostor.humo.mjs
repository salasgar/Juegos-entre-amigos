// El Impostor: una partida en un solo móvil y otra en una sala con cuatro pestañas, hasta la clasificación.
import assert from 'node:assert/strict'
import parejas from '../../datos/impostor.js'
import { separarEmoji } from '../../js/nucleo/texto.js'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '02-salas'
const PAREJAS = Object.values(parejas).flat().map(({ a, b }) => [a, b].map((x) => separarEmoji(x).texto))

/** Mantiene pulsada la palabra, la lee, y comprueba que al soltar se tapa. */
async function mirarPalabra(pagina, nombreCaptura) {
  const boton = pagina.locator('[data-prueba="palabra"]')
  await boton.scrollIntoViewIfNeeded()
  const { x, y, width, height } = await boton.boundingBox()
  await pagina.mouse.move(x + width / 2, y + height / 2)
  await pagina.mouse.down()
  const palabra = await pagina.locator('[data-prueba="palabra-vista"]').innerText()
  if (nombreCaptura) await captura(pagina, nombreCaptura, CARPETA)
  await pagina.mouse.up()
  await pagina.locator('[data-prueba="palabra-vista"]').waitFor({ state: 'detached' })
  return palabra
}

/** Quién es el impostor según lo que ha visto cada uno: { nombre: palabra }. */
function impostorDe(palabras) {
  const quienes = Object.keys(palabras)
  const impostor = quienes.find((q) => quienes.filter((o) => palabras[o] === palabras[q]).length === 1)
  const comun = palabras[quienes.find((q) => q !== impostor)]
  assert.equal(quienes.filter((q) => palabras[q] === comun).length, quienes.length - 1, 'todos menos uno tienen la misma')
  assert.ok(PAREJAS.some((p) => p.includes(comun) && p.includes(palabras[impostor])), 'las dos palabras son una pareja')
  return impostor
}

const leerPuntos = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

await prueba('El Impostor en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/impostor' }, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  const nombres = ['Ana', 'Leo', 'Maximiliano']
  const puntos = { Ana: 0, Leo: 0, Maximiliano: 0 }
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  await tocar('rondas-menos')
  await tocar('rondas-menos')
  await tocar('tandas-menos')
  await tocar('nivel-fijo')
  await captura(pagina, 'mesa-2-opciones', CARPETA)
  await tocar('nivel-fijo-1')
  await tocar('empezar')
  for (let ronda = 1; ronda <= 3; ronda++) {
    const palabras = {}
    for (const nombre of nombres) {
      await pagina.locator('.cortina', { hasText: nombre }).tap()
      palabras[nombre] = await mirarPalabra(pagina, ronda === 1 && nombre === 'Maximiliano' ? 'mesa-3-palabra' : '')
      await tocar('listo')
    }
    const impostor = impostorDe(palabras)
    await esperarTexto('y seguís hacia la derecha')
    if (ronda === 1) {
      await captura(pagina, 'mesa-4-pistas', CARPETA)
      await tocar('repasar')
      await captura(pagina, 'mesa-5-repasar', CARPETA)
      await tocar('repasa-j2')
      await tocar('cortina')
      assert.equal(await mirarPalabra(pagina), palabras.Leo)
      await tocar('listo')
    }
    await tocar('seguir')
    // Votan todos al impostor, también él mismo, menos Leo, que vota a otro si no es el impostor.
    for (const nombre of nombres) {
      await pagina.locator('.cortina', { hasText: nombre }).tap()
      const falla = nombre === 'Leo' && impostor !== 'Leo'
      const a = falla ? nombres.find((n) => n !== impostor) : impostor
      await tocar(`jugador-j${nombres.indexOf(a) + 1}`)
      if (ronda === 1 && nombre === 'Ana') await captura(pagina, 'mesa-6-voto', CARPETA)
      await tocar('votar')
      if (!falla) puntos[nombre] += 1
    }
    assert.match(await pagina.locator('[data-prueba="impostor"]').innerText(), new RegExp(impostor))
    assert.deepEqual(await leerPuntos(pagina), puntos)
    if (ronda === 1) await captura(pagina, 'mesa-7-resultado', CARPETA)
    await tocar('siguiente')
  }
  await pagina.locator('[data-prueba="podio"]').waitFor()
  assert.deepEqual(await leerPuntos(pagina), puntos)
})

await prueba('El Impostor en una sala', { sala: true, jugadores: grupo([4, 3, 2, 1]), juego: 'impostor' }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas } = app
  const nombres = ['Ana', 'Leo', 'Maximiliano', 'Hugo']
  const puntos = Object.fromEntries(nombres.map((n) => [n, 0]))
  await captura(pagina, 'sala-4-vestibulo-con-juego', CARPETA)
  await captura(de('Leo'), 'sala-5-vestibulo-los-demas', CARPETA)
  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'empezar')

  for (let ronda = 1; ronda <= 3; ronda++) {
    const palabras = {}
    await enTodas(async (p, { nombre }) => {
      await p.getByText(`Ronda ${ronda} de 3`).waitFor()
      palabras[nombre] = await mirarPalabra(p, ronda === 1 && nombre === 'Ana' ? 'sala-6-palabra' : '')
      if (ronda === 1 && nombre === 'Leo') await captura(p, 'sala-7-palabra-tapada', CARPETA)
      if (ronda === 2 && nombre === 'Hugo') return // Hugo no dice que está listo: sigue la anfitriona
      await tocar(p, 'listo')
      if (ronda === 1 && nombre === 'Ana') await captura(p, 'sala-8-esperando', CARPETA)
    })
    if (ronda === 2) await tocarEn(0, 'forzar')
    const impostor = impostorDe(palabras)
    for (const tanda of ['Primera tanda', 'Segunda tanda']) {
      for (const p of paginas) await p.getByText(tanda).waitFor()
      if (ronda === 1 && tanda === 'Primera tanda') {
        await captura(pagina, 'sala-9-pistas-anfitriona', CARPETA)
        await captura(de('Leo'), 'sala-10-pistas', CARPETA)
        assert.equal(await mirarPalabra(de('Leo')), palabras.Leo, 'la palabra se puede volver a mirar')
        await de('Leo').reload()
        await de('Leo').getByText(tanda).waitFor()
        await pagina.reload() // también la anfitriona, y la partida sigue
        await pagina.getByText(tanda).waitFor()
        assert.equal(await mirarPalabra(pagina), palabras.Ana)
      }
      await tocarEn(0, 'seguir')
    }
    // Todos aciertan menos Leo, que vota a otro; en la última ronda, Hugo no vota y la anfitriona cierra.
    await enTodas(async (p, { nombre }) => {
      if (ronda === 3 && nombre === 'Hugo') return
      const a = nombre === 'Leo' ? nombres.find((n) => n !== impostor) : impostor
      if (ronda === 1 && nombre === 'Ana') { // cambia de idea
        await tocar(p, 'jugador-j2')
        await tocar(p, 'votar')
        await p.locator('[data-prueba="votado"]').waitFor()
        await captura(p, 'sala-11-votado', CARPETA)
      }
      if (!(ronda === 1 && nombre === 'Ana' && a === 'Leo')) {
        await tocar(p, `jugador-j${nombres.indexOf(a) + 1}`)
        await tocar(p, 'votar')
      }
      if (nombre !== 'Leo') puntos[nombre] += 1
    })
    if (ronda === 3) await tocarEn(0, 'forzar')
    for (const p of paginas) {
      assert.match(await p.locator('[data-prueba="impostor"]').innerText(), new RegExp(impostor))
      assert.deepEqual(await leerPuntos(p), puntos)
    }
    if (ronda === 1) await captura(de('Leo'), 'sala-12-resultado', CARPETA)
    if (ronda === 3) await captura(pagina, 'sala-13-resultado-sin-un-voto', CARPETA)
    await tocarEn(0, 'siguiente')
  }

  for (const p of paginas) {
    await p.locator('[data-prueba="podio"]').waitFor()
    assert.deepEqual(await leerPuntos(p), puntos)
  }
  await captura(pagina, 'sala-14-final-anfitriona', CARPETA)
  await captura(de('Hugo'), 'sala-15-final', CARPETA)
  await tocarEn(0, 'otra-partida')
  await de('Hugo').getByText('Ronda 1 de 3').waitFor()
})

async function tocar(pagina, cual) {
  await pagina.locator(`[data-prueba="${cual}"]`).first().tap()
}
