// ¡Basta!: una partida en voz alta en un móvil y otra en una sala con cuatro pestañas, hasta la clasificación.
// El reloj se para mientras se escribe y se mira: así ningún turno caduca solo en una máquina lenta.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '09-basta'

const reloj = ({ pagina, contexto }) => ({
  parar: async () => contexto.clock.pauseAt(await pagina.evaluate(() => Date.now() + 500)),
  andar: () => contexto.clock.resume(),
})

const leerPuntos = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

await prueba('¡Basta! en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/basta', reloj: true }, async (app) => {
  const { pagina, esperarTexto, adelantar } = app
  // Con el reloj parado, la pantalla se repinta al adelantarlo.
  const tocar = async (cual) => { await app.tocar(cual); await adelantar(100) }
  const { parar } = reloj(app)
  // Con el reloj parado no corren los temporizadores con los que Preact carga y pinta (el módulo del juego llega cuando
  // llega): se empuja el reloj a poquitos hasta que aparezca lo que se espera.
  const ver = async (prueba) => {
    const buscado = pagina.locator(`[data-prueba="${prueba}"]`)
    for (let i = 0; i < 200 && !(await buscado.isVisible()); i++) {
      await adelantar(20)
      await new Promise((seguir) => setTimeout(seguir, 30))
    }
    await buscado.waitFor()
  }
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  for (let i = 0; i < 4; i++) await tocar('fallos-menos')
  await captura(pagina, 'mesa-2-opciones', CARPETA)
  await parar()
  await tocar('empezar')
  await ver('comenzar')
  await captura(pagina, 'mesa-3-presentar', CARPETA)
  // Antes del «¡Ya!», quien lleva el móvil puede pedir otra letra y otra categoría.
  const letraMesa = async () => (await pagina.locator('[data-prueba="letra"]').getAttribute('aria-label')).replace('Letra ', '')
  const categoriaMesa = () => pagina.locator('[data-prueba="categoria"]').textContent()
  const letra0 = await letraMesa()
  await tocar('otra-letra')
  assert.notEqual(await letraMesa(), letra0)
  const categoria0 = await categoriaMesa()
  await tocar('otras-categorias')
  assert.notEqual(await categoriaMesa(), categoria0)
  await captura(pagina, 'mesa-3b-presentar-cambiado', CARPETA)
  await tocar('comenzar')

  const puntos = { Ana: 0, Leo: 0, Maximiliano: 0 }
  const vistos = new Set()
  for (let fallos = 1; fallos <= 6; fallos++) {
    // Un turno bueno y, al siguiente, un fallo: por tiempo o porque no vale.
    for (const paso of ['dicho', 'fallo']) {
      await ver('quien')
      const quien = await pagina.locator('[data-prueba="quien"]').innerText()
      if (await pagina.locator('[data-prueba="leido"]').count()) {
        assert.equal(quien, 'Leo', 'solo a los peques se les lee antes')
        if (!vistos.has('lectura')) await captura(pagina, 'mesa-4-lectura-peque', CARPETA)
        vistos.add('lectura')
        await tocar('leido')
      }
      await ver('dicho')
      if (!vistos.has(quien)) await captura(pagina, `mesa-5-turno-${quien.toLowerCase()}`, CARPETA)
      vistos.add(quien)
      if (paso === 'dicho') {
        await tocar('dicho')
        puntos[quien] += 1
        await adelantar(100)
      } else if (fallos % 2) {
        await adelantar(13_000)
        await esperarTexto(`¡Tiempo, ${quien}!`)
      } else {
        await tocar('novale')
        await esperarTexto(`¡Esa no vale, ${quien}!`)
      }
    }
    if (fallos === 1) await captura(pagina, 'mesa-6-fallo', CARPETA)
    await tocar('siguiente')
    if (fallos < 6) {
      await ver('comenzar')
      await tocar('comenzar')
    }
  }
  await ver('podio')
  assert.deepEqual(await leerPuntos(pagina), puntos)
  await captura(pagina, 'mesa-7-final', CARPETA)
})

await prueba('¡Basta! en una sala', { sala: true, jugadores: grupo([4, 3, 2, 1]), juego: 'basta', reloj: true }, async (app) => {
  const { pagina, paginas, tocarEn, de, adelantar } = app
  const { parar, andar } = reloj(app)
  const [ana, leo, maxi, hugo] = paginas
  const nombres = ['Ana', 'Leo', 'Maximiliano', 'Hugo']
  const en = (p, prueba) => p.locator(`[data-prueba="${prueba}"]`)
  const campo = (p, i) => en(p, `campo-${i}`)
  const letraDe = async (p) => (await en(p, 'letra').getAttribute('aria-label')).replace('Letra ', '')
  const rellenar = async (p, textos) => { for (const [i, t] of textos.entries()) if (t) await campo(p, i).fill(t) }

  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'empezar')
  for (const p of paginas) await campo(p, 5).waitFor()
  await parar()

  // Solo quien dirige puede pedir otra letra u otras categorías, antes de que nadie conteste.
  assert.equal(await en(leo, 'cambios').count(), 0)
  const L0 = await letraDe(ana)
  const categorias0 = await ana.locator('.bs-campo label, .bs-campo input').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') ?? e.textContent).join('|'))
  await captura(ana, 'sala-0-cambios', CARPETA)
  await tocarEn(0, 'otras-categorias')
  for (let i = 0; i < 100 && (await ana.locator('.bs-campo label, .bs-campo input').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') ?? e.textContent).join('|'))) === categorias0; i++) {
    await adelantar(100)
  }
  await tocarEn(0, 'otra-letra')
  for (let i = 0; i < 100 && (await letraDe(leo)) === L0; i++) await adelantar(100)
  assert.notEqual(await letraDe(leo), L0)
  assert.equal(await letraDe(leo), await letraDe(ana))

  // Ronda 1: Ana dice «¡Basta!».
  const L = await letraDe(ana)
  for (const p of paginas) assert.equal(await letraDe(p), L)
  await captura(hugo, 'sala-1-escribir-peque', CARPETA)
  await rellenar(leo, [`${L}a`, `${L}eo uno`, `${L}eo dos`, `${L}eo tres`])
  assert.ok(await en(leo, 'basta').isDisabled(), 'a Leo, de 14, le falta la quinta')
  await rellenar(leo, ['', '', '', '', `${L}eo cuatro`])
  assert.ok(!(await en(leo, 'basta').isDisabled()))
  await rellenar(maxi, ['ñu', `${L}aximiliano con una respuesta muy larga`.slice(0, 30)])
  await maxi.getByText(`Tiene que empezar por ${L}`).waitFor()
  await captura(maxi, 'sala-2-escribir-mal', CARPETA)

  // Con el teclado abierto, el botón queda por encima.
  await campo(leo, 2).tap()
  await leo.evaluate(() => {
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => 500 })
    window.visualViewport.dispatchEvent(new Event('resize'))
  })
  await adelantar(100)
  const caja = await en(leo, 'basta').boundingBox()
  assert.ok(caja.y + caja.height <= 500, `el botón queda tapado por el teclado: ${caja.y + caja.height}`)
  await captura(leo, 'sala-3-con-teclado', CARPETA)
  await leo.evaluate(() => {
    delete window.visualViewport.height
    window.visualViewport.dispatchEvent(new Event('resize'))
  })

  await adelantar(500) // se manda lo escrito
  await andar()
  await leo.reload()
  await campo(leo, 4).waitFor()
  assert.equal(await campo(leo, 4).inputValue(), `${L}eo cuatro`, 'al recargar sigue lo escrito')
  await parar()

  await rellenar(ana, [`${L}a`, `${L}na uno`, `${L}na dos`, `${L}na tres`, `${L}na cuatro`, `${L}na cinco`])
  await adelantar(500)
  await en(ana, 'basta').tap()
  await en(leo, 'corte').waitFor()
  await en(ana, 'corte').waitFor()
  await captura(leo, 'sala-4-han-dicho-basta', CARPETA)
  await captura(ana, 'sala-5-quien-ha-dicho-basta', CARPETA)
  await adelantar(10_500)

  for (const p of paginas) await en(p, 'categoria').waitFor()
  const fila = (p, nombre) => p.locator(`.bs-fila[data-nombre="${nombre}"]`)
  const puntosDe = async (p, nombre) => Number(await fila(p, nombre).getAttribute('data-puntos'))
  assert.deepEqual(await Promise.all(nombres.map((n) => puntosDe(hugo, n))), [5, 5, 0, 0])
  assert.ok(await fila(ana, 'Ana').isDisabled(), 'la propia no se protesta')
  await captura(ana, 'sala-6-revision', CARPETA)
  await fila(maxi, 'Leo').tap()
  await fila(hugo, 'Leo').tap()
  await maxi.locator('.bs-fila[data-nombre="Leo"][data-puntos="0"]').waitFor()
  await ana.locator('.bs-fila[data-nombre="Leo"][data-puntos="0"]').waitFor()
  await captura(hugo, 'sala-7-protestada', CARPETA)
  for (let cat = 1; cat <= 6; cat++) {
    await ana.getByText(`Categoría ${cat} de 6`).waitFor()
    await tocarEn(0, 'seguir')
  }
  const puntos = { Ana: 60, Leo: 40, Maximiliano: 10, Hugo: 0 }
  for (const p of paginas) {
    await en(p, 'bono').waitFor()
    assert.deepEqual(await leerPuntos(p), puntos)
  }
  await captura(leo, 'sala-8-resumen', CARPETA)
  await andar()
  await tocarEn(0, 'siguiente')

  // Ronda 2: la cierra la anfitriona.
  await ana.getByText('Ronda 2 de 3').waitFor()
  await parar()
  const L2 = await letraDe(ana)
  assert.notEqual(L2, L)
  await rellenar(hugo, [`${L2}ola`])
  await adelantar(500)
  await tocarEn(0, 'forzar')
  for (const p of paginas) await en(p, 'categoria').waitFor()
  for (let cat = 1; cat <= 6; cat++) {
    await ana.getByText(`Categoría ${cat} de 6`).waitFor()
    await tocarEn(0, 'seguir')
  }
  puntos.Hugo += 10
  await en(hugo, 'siguiente').waitFor({ state: 'detached' })
  await en(ana, 'siguiente').waitFor()
  assert.deepEqual(await leerPuntos(de('Hugo')), puntos)
  await andar()
  await tocarEn(0, 'siguiente')

  // Ronda 3: se acaba el tiempo.
  await ana.getByText('Ronda 3 de 3').waitFor()
  await parar()
  await adelantar(91_000)
  for (let cat = 1; cat <= 6; cat++) {
    await ana.getByText(`Categoría ${cat} de 6`).waitFor()
    await tocarEn(0, 'seguir')
  }
  await en(ana, 'siguiente').waitFor()
  await andar()
  await tocarEn(0, 'siguiente')
  for (const p of paginas) {
    await en(p, 'podio').waitFor()
    assert.deepEqual(await leerPuntos(p), puntos)
  }
  await captura(pagina, 'sala-9-final', CARPETA)
})
