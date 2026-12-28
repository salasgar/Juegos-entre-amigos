// Sabelotodo: una partida en un solo móvil, otra en una sala con cuatro pestañas y el máximo de jugadores, hasta el final.
import assert from 'node:assert/strict'
import { BANCOS } from '../../js/nucleo/preguntas.js'
import { captura, grupo, prueba, tocar as tocarEnPagina } from './arnes.mjs'

const CARPETA = '08-sabelotodo'
const PREGUNTAS = new Map(Object.values(BANCOS).flatMap((b) => Object.values(b).flat()).map((q) => [q.p, q]))

/** Pulsa la opción correcta (o una mala) de la pregunta que haya en esa página. */
async function contestar(pagina, bien = true) {
  const enunciado = await pagina.locator('[data-prueba="pregunta"]').innerText()
  const q = PREGUNTAS.get(enunciado)
  assert.ok(q, `pregunta desconocida: ${enunciado}`)
  const correcta = q.o[0]
  const textos = await pagina.locator('[data-prueba^="opcion-"]').allInnerTexts()
  const limpio = (t) => t.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim()
  const i = textos.findIndex((t) => limpio(t) === limpio(correcta))
  assert.ok(i >= 0, `no está la correcta «${correcta}» entre ${textos}`)
  await tocarEnPagina(pagina, `opcion-${bien ? i : (i + 1) % 4}`)
}

/**
 * Deja la hora quieta (los temporizadores siguen) para que, en una máquina lenta, las preguntas no caduquen solas.
 * Devuelve la función que la adelanta. Hace falta `reloj: true`.
 */
async function relojQuieto({ contexto, pagina }) {
  let ahora = await pagina.evaluate(() => Date.now())
  await contexto.clock.setFixedTime(ahora)
  return async (ms) => {
    ahora += ms
    await contexto.clock.setFixedTime(ahora)
    await contexto.clock.runFor(ms)
  }
}

const numero = (texto) => Number(texto.replace('−', '-'))
const puntosDelMarcador = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

await prueba('Sabelotodo en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/sabelotodo', reloj: true }, async (app) => {
  const { pagina, tocar } = app
  let adelantar = await relojQuieto(app)
  const nombres = ['Ana', 'Leo', 'Maximiliano']
  const puntos = { Ana: 0, Leo: 0, Maximiliano: 0 }
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  assert.equal(await pagina.locator('[data-prueba="rondas-menos"]').isDisabled(), true, 'en un móvil nace con 5 rondas, el mínimo')
  await tocar('empezar')
  for (let ronda = 1; ronda <= 5; ronda++) {
    for (const nombre of nombres) {
      const primera = ronda === 1
      await pagina.getByText(`Le toca a ${nombre}`).waitFor()
      if (primera && nombre === 'Maximiliano') await captura(pagina, 'mesa-2-turno', CARPETA)
      await tocar('girar')
      await adelantar(3100)
      await pagina.locator('[data-prueba="ver-pregunta"]:enabled').waitFor()
      if (ronda === 1 && nombre === 'Ana') {
        await tocar('juego')
        await captura(pagina, 'mesa-3-ruleta', CARPETA)
      }
      if (ronda === 5) assert.equal(await pagina.locator('[data-prueba="juego"]').count(), 0, 'en la final no se apuesta')
      await tocar('ver-pregunta')
      await pagina.locator('[data-prueba="pregunta"]').waitFor()
      if (primera && nombre === 'Leo') {
        await pagina.locator('[data-prueba="cronometro"]').waitFor() // la peque: el reloj sale al acabar la lectura
        await captura(pagina, 'mesa-4-pregunta-peque', CARPETA)
      }
      if (primera && nombre === 'Ana') await captura(pagina, 'mesa-5-pregunta', CARPETA)
      const bien = !(ronda === 2 && nombre === 'Leo')
      if (ronda === 3 && nombre === 'Maximiliano') await adelantar(31_000)
      else await contestar(pagina, bien)
      const ganados = numero(await pagina.locator('[data-prueba="ganados"]').innerText())
      assert.equal(ganados > 0, bien && !(ronda === 3 && nombre === 'Maximiliano'))
      puntos[nombre] += ganados
      assert.deepEqual(await puntosDelMarcador(pagina), puntos)
      if (ronda === 1) await captura(pagina, `mesa-6-solucion-${nombre.toLowerCase()}`, CARPETA)
      if (ronda === 3 && nombre === 'Maximiliano') await captura(pagina, 'mesa-7-sin-tiempo', CARPETA)
      if (ronda === 2 && nombre === 'Ana') {
        await pagina.reload()
        await pagina.locator('[data-prueba="siguiente"]').waitFor()
        adelantar = await relojQuieto(app)
      }
      await tocar('siguiente')
    }
  }
  await pagina.locator('[data-prueba="podio"]').waitFor()
  assert.deepEqual(await puntosDelMarcador(pagina), puntos)
  await captura(pagina, 'mesa-8-final', CARPETA)
})

const leerTodos = (pagina) => pagina.locator('[data-prueba="todos"] button')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

await prueba('Sabelotodo en una sala', { sala: true, jugadores: grupo([4, 1, 2, 3]), juego: 'sabelotodo', reloj: true }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas } = app
  const adelantar = await relojQuieto(app)
  for (let i = 0; i < 5; i++) await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'empezar')
  for (let ronda = 1; ronda <= 5; ronda++) {
    for (const p of paginas) await p.locator('[data-prueba="tema"]').waitFor()
    await adelantar(3100)
    for (const p of paginas) await p.locator('[data-prueba="tema"]', { hasNotText: 'Girando' }).waitFor()
    if (ronda === 1) {
      await tocarEn('Leo', 'juego')
      await captura(de('Leo'), 'sala-1-ruleta', CARPETA)
      await captura(pagina, 'sala-2-ruleta-anfitriona', CARPETA)
    }
    if (ronda === 2) await adelantar(5100) // se acaba el tiempo de decidir
    else await tocarEn(0, 'forzar')
    for (const p of paginas) await p.locator('[data-prueba="pregunta"]').waitFor()
    if (ronda === 1) {
      await captura(pagina, 'sala-3-pregunta', CARPETA)
      await de('Leo').locator('[data-prueba="cronometro"]').waitFor()
      await captura(de('Leo'), 'sala-4-pregunta-peque', CARPETA)
      await de('Hugo').reload()
      await de('Hugo').locator('[data-prueba="pregunta"]').waitFor()
    }
    if (ronda === 3) {
      await contestar(pagina)
      await adelantar(61_000) // los demás se quedan sin tiempo
    } else {
      await enTodas(async (p, { nombre }) => {
        if (ronda === 4 && nombre === 'Hugo') return // Hugo no contesta: cierra la anfitriona
        await contestar(p, !(nombre === 'Maximiliano' && ronda === 2))
        if (ronda === 1 && nombre === 'Ana') {
          await p.locator('[data-prueba="hechos"]').waitFor()
          await captura(p, 'sala-5-esperando', CARPETA)
        }
      })
      if (ronda === 4) await tocarEn(0, 'forzar')
    }
    for (const p of paginas) await p.locator('[data-prueba="todos"]').waitFor()
    const puntos = await leerTodos(pagina)
    for (const p of paginas) assert.deepEqual(await leerTodos(p), puntos)
    if (ronda === 1) {
      assert.ok(puntos.Ana > 0 && puntos.Leo >= 200, JSON.stringify(puntos)) // Leo se la jugó y acertó
      await captura(pagina, 'sala-6-solucion', CARPETA)
      await captura(de('Leo'), 'sala-7-solucion-peque', CARPETA)
      await tocarEn('Hugo', 'ver-j2')
      await captura(de('Hugo'), 'sala-8-pregunta-ajena', CARPETA)
      await tocarEn('Hugo', 'cerrar-pregunta')
    }
    if (ronda === 2) await captura(de('Maximiliano'), 'sala-9-fallo', CARPETA)
    if (ronda === 5) await captura(pagina, 'sala-10-final-doble', CARPETA)
    await tocarEn(0, 'siguiente')
  }
  for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
  await captura(de('Leo'), 'sala-11-podio', CARPETA)
})

await prueba('Sabelotodo con doce', { sala: true, jugadores: grupo([4, 1, 2, 3, 4, 1, 2, 3, 4, 2, 3, 4]), juego: 'sabelotodo', reloj: true }, async (app) => {
  const { pagina, paginas, tocarEn } = app
  const adelantar = await relojQuieto(app)
  await tocarEn(0, 'empezar')
  await adelantar(3100)
  await tocarEn(0, 'forzar')
  await pagina.locator('[data-prueba="pregunta"]').waitFor()
  await contestar(pagina)
  await pagina.locator('[data-prueba="hechos"]').waitFor()
  await captura(pagina, 'doce-1-esperando', CARPETA)
  await tocarEn(0, 'forzar')
  for (const p of paginas) await p.locator('[data-prueba="todos"]').waitFor()
  await captura(pagina, 'doce-2-solucion', CARPETA)
})
