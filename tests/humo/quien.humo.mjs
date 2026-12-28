// ¿Quién de nosotros…?: «a la de tres» y voto secreto en un móvil, y una sala con cuatro pestañas, hasta la clasificación.
import assert from 'node:assert/strict'
import preguntas from '../../datos/quien.js'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '12-quien'
const toque = (pagina, cual) => pagina.locator(`[data-prueba="${cual}"]`).first().tap()
const enunciado = (pagina) => pagina.locator('[data-prueba="pregunta"] strong').innerText()
const nivelDe = (texto) => preguntas.find((p) => `${p.t}?` === texto)?.n
const leerPuntos = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))
const diplomas = (pagina) => pagina.locator('[data-nombre][data-titulos]')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.titulos)])))

await prueba('¿Quién de nosotros…? a la de tres', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/quien', reloj: true }, async (app) => {
  const { pagina, tocar, adelantar } = app
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  for (let i = 0; i < 5; i++) await tocar('preguntas-menos')
  await tocar('empezar')
  for (let ronda = 1; ronda <= 5; ronda++) {
    await pagina.getByText(`Pregunta ${ronda} de 5`).waitFor()
    assert.equal(nivelDe(await enunciado(pagina)), 1, 'con un peque solo salen las suyas')
    if (ronda === 1) {
      const antes = await enunciado(pagina)
      await captura(pagina, 'mesa-2-pregunta', CARPETA)
      await tocar('otra')
      assert.notEqual(await enunciado(pagina), antes)
      await pagina.getByText('Pregunta 1 de 5').waitFor()
    }
    await tocar('seguir')
    if (ronda === 1) {
      await pagina.locator('[data-prueba="cuenta"]').waitFor()
      await captura(pagina, 'mesa-3-cuenta', CARPETA)
    }
    await adelantar(3200)
    await pagina.getByText('¡Señalad!').waitFor()
    await tocar('jugador-j3')
    if (ronda === 2) await tocar('jugador-j1') // empate
    if (ronda === 1) await captura(pagina, 'mesa-4-senalar', CARPETA)
    await tocar('senalados')
    await pagina.locator('[data-prueba="titulo"]').waitFor()
    if (ronda <= 2) await captura(pagina, `mesa-5-titulo-${ronda}`, CARPETA)
    await tocar('siguiente')
  }
  await pagina.locator('[data-prueba="clasificacion"]').waitFor()
  assert.deepEqual(await diplomas(pagina), { Maximiliano: 5, Ana: 1, Leo: 0 })
  await captura(pagina, 'mesa-6-diplomas', CARPETA)
  await tocar('clasificacion')
  await pagina.locator('[data-prueba="podio"]').waitFor()
  assert.deepEqual(await leerPuntos(pagina), { Maximiliano: 5, Ana: 1, Leo: 0 })
  await captura(pagina, 'mesa-7-final', CARPETA)
})

await prueba('¿Quién de nosotros…? con voto secreto y 12 jugadores', { jugadores: grupo([4, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3, 4]), ruta: '#/juego/quien' }, async (app) => {
  const { pagina, tocar } = app
  for (let i = 0; i < 5; i++) await tocar('preguntas-menos')
  await tocar('forma-secreto')
  await captura(pagina, 'mesa-8-opciones-secreto', CARPETA)
  await tocar('empezar')
  for (let ronda = 1; ronda <= 5; ronda++) {
    assert.ok(nivelDe(await enunciado(pagina)) <= 2)
    await tocar('seguir')
    for (let i = 1; i <= 12; i++) {
      await pagina.locator('.cortina').tap()
      // En la primera, todos a Maximiliano (todos los votos a uno); después, repartidos.
      await tocar(`jugador-j${ronda === 1 ? 3 : ((i + ronda) % 4) + 1}`)
      if (ronda === 1 && i === 3) await captura(pagina, 'mesa-9-voto-12', CARPETA)
      await tocar('votar')
    }
    await pagina.locator('[data-prueba="titulo"]').waitFor()
    if (ronda <= 2) await captura(pagina, `mesa-10-recuento-12-${ronda}`, CARPETA)
    if (ronda === 1) {
      await pagina.locator('[data-prueba="titulo"]').scrollIntoViewIfNeeded()
      await captura(pagina, 'mesa-11-recuento-12-abajo', CARPETA)
    }
    await tocar('siguiente')
  }
  await pagina.locator('[data-prueba="clasificacion"]').waitFor()
  await captura(pagina, 'mesa-12-diplomas-12', CARPETA)
  await tocar('clasificacion')
  await pagina.locator('[data-prueba="podio"]').waitFor()
})

await prueba('¿Quién de nosotros…? en una sala', { sala: true, jugadores: grupo([4, 3, 2, 3]), juego: 'quien' }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas } = app
  const nombres = ['Ana', 'Leo', 'Maximiliano', 'Hugo']
  const puntos = Object.fromEntries(nombres.map((n) => [n, 0]))
  for (let i = 0; i < 5; i++) await tocarEn(0, 'preguntas-menos')
  await tocarEn(0, 'empezar')
  for (let ronda = 1; ronda <= 5; ronda++) {
    for (const p of paginas) await p.getByText(`Pregunta ${ronda} de 5`).waitFor()
    if (ronda === 1) {
      const antes = await enunciado(pagina)
      await tocarEn(0, 'otra')
      for (const p of paginas) await p.waitForFunction((a) => document.querySelector('[data-prueba="pregunta"] strong')?.textContent !== a, antes)
      await captura(pagina, 'sala-1-voto-anfitriona', CARPETA)
      await captura(de('Leo'), 'sala-2-voto', CARPETA)
    }
    if (ronda === 2) {
      assert.equal(await pagina.locator('[data-prueba="forzar"]').isDisabled(), true, 'sin votos no se puede cerrar')
      await pagina.locator('[data-prueba="sin-votos"]').waitFor()
    }
    await enTodas(async (p, { nombre }) => {
      if (ronda === 2 && nombre === 'Hugo') return // Hugo no vota: cierra la anfitriona
      // Todos votan a Ana, menos Leo, que se vota a sí mismo.
      await toque(p, `jugador-j${nombre === 'Leo' ? 2 : 1}`)
      await toque(p, 'votar')
      if (nombre !== 'Leo') puntos[nombre] += 1
      if (ronda === 1 && nombre === 'Ana') {
        await p.locator('[data-prueba="votado"]').waitFor()
        await captura(p, 'sala-3-votado', CARPETA)
        await p.reload()
        await p.locator('[data-prueba="votado"]').waitFor()
      }
    })
    if (ronda === 2) await tocarEn(0, 'forzar')
    for (const p of paginas) {
      await p.locator('[data-prueba="titulo"]').waitFor()
      assert.deepEqual(await leerPuntos(p), puntos)
    }
    if (ronda === 1) {
      await captura(de('Leo'), 'sala-4-recuento', CARPETA)
      await de('Leo').reload()
      await de('Leo').locator('[data-prueba="titulo"]').waitFor()
    }
    await tocarEn(0, 'siguiente')
  }
  for (const p of paginas) {
    await p.locator('[data-nombre="Ana"][data-titulos="5"]').waitFor()
  }
  await captura(de('Leo'), 'sala-5-diplomas', CARPETA)
  await captura(pagina, 'sala-6-diplomas-anfitriona', CARPETA)
  await tocarEn(0, 'clasificacion')
  for (const p of paginas) {
    await p.locator('[data-prueba="podio"]').waitFor()
    assert.deepEqual(await leerPuntos(p), puntos)
  }
})
