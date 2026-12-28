// Cuento disparatado: una partida en un solo móvil y otra en una sala con cuatro pestañas, hasta la clasificación.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '11-cuento'
const PALABRAS = ['jirafa', 'el garaje', 'croquetas', 'un paraguas', 'Manolo', 'bailar el hula', 'caramba', 'la nariz', 'morado clarito', 'calcetines desparejados',
  'un gorro de lana', 'bombero', 'pum', 'parchís', 'sueño']

const leerPuntos = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

await prueba('Cuento disparatado en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/cuento' }, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  await tocar('cuentos-menos')
  await tocar('empezar')
  let puntos = 0
  for (let cuento = 1; cuento <= 2; cuento++) {
    await esperarTexto(`Cuento ${cuento} de 2`)
    const escritas = []
    const vistos = new Set()
    for (let i = 0; await pagina.locator('[data-prueba="pide"]').count(); i++) {
      const quien = await pagina.locator('.cu-quien b').innerText()
      const peque = quien === 'Leo'
      if (cuento === 1 && !vistos.has(quien)) await captura(pagina, `mesa-2-pide-${quien}`, CARPETA)
      vistos.add(quien)
      if (i === 1) await tocar('ejemplo')
      else {
        const palabra = PALABRAS[i % PALABRAS.length]
        if (peque) assert.ok((await pagina.locator('.cu-pide-grande').count()) === 1)
        await pagina.locator('[data-prueba="palabra"]').fill(palabra)
        escritas.push(palabra)
        await tocar('listo')
      }
      await pagina.waitForTimeout(30)
    }
    await pagina.locator('[data-prueba="texto"]').waitFor()
    const texto = (await pagina.locator('[data-prueba="texto"]').innerText()).toLowerCase()
    for (const p of escritas) assert.ok(texto.includes(p.toLowerCase().replace(/^el /, '')), p)
    if (cuento === 1) {
      await captura(pagina, 'mesa-3-cuento', CARPETA)
      await pagina.locator('.cuerpo').last().evaluate((c) => c.scrollTo(0, c.scrollHeight))
      await captura(pagina, 'mesa-4-cuento-abajo', CARPETA)
      await pagina.reload()
      await pagina.locator('[data-prueba="texto"]').waitFor()
    }
    await tocar('votar-ya')
    await pagina.locator('button.cu-votable').first().tap()
    if (cuento === 1) {
      // «Volver a oír el cuento» durante el voto: empieza a leer (el botón pasa a «Parar») y se puede cortar.
      const leer = pagina.locator('[data-prueba="leer"]')
      await leer.getByText('Volver a oír el cuento').waitFor()
      await leer.tap()
      await leer.getByText('Parar').waitFor()
      await captura(pagina, 'mesa-5b-voto-leyendo', CARPETA)
      await leer.tap()
      await leer.getByText('Volver a oír el cuento').waitFor()
    }
    if (cuento === 1) await captura(pagina, 'mesa-5-voto', CARPETA)
    await tocar('votar')
    puntos += 2
    assert.equal(Object.values(await leerPuntos(pagina)).reduce((a, b) => a + b), puntos)
    if (cuento === 1) await captura(pagina, 'mesa-6-resultado', CARPETA)
    await tocar('siguiente')
  }
  await pagina.locator('[data-prueba="podio"]').waitFor()
})

await prueba('Cuento disparatado en una sala', { sala: true, jugadores: grupo([4, 1, 3, 2]), juego: 'cuento' }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas } = app
  await tocarEn(0, 'cuentos-menos')
  await tocarEn(0, 'empezar')
  for (let cuento = 1; cuento <= 2; cuento++) {
    let i = 0
    await enTodas(async (p, { nombre }) => {
      await p.getByText(`Cuento ${cuento} de 2`).waitFor()
      if (cuento === 2 && nombre === 'Hugo') return // Hugo no contesta: cierra la anfitriona
      if (cuento === 1 && (nombre === 'Leo' || nombre === 'Maximiliano')) await captura(p, `sala-1-pide-${nombre}`, CARPETA)
      while (await p.locator('[data-prueba="pide"]').count()) {
        const antes = await p.locator('.cu-pedir small').first().innerText()
        await p.locator('[data-prueba="palabra"]').fill(PALABRAS[i++ % PALABRAS.length])
        await p.locator('[data-prueba="listo"]').tap()
        await p.waitForFunction((a) => document.querySelector('.cu-pedir small')?.textContent !== a, antes)
      }
      if (cuento === 1 && nombre === 'Ana') await captura(p, 'sala-2-esperando', CARPETA)
    })
    if (cuento === 2) await tocarEn(0, 'forzar')
    for (const p of paginas) await p.locator('[data-prueba="texto"]').waitFor()
    if (cuento === 1) {
      await captura(pagina, 'sala-3-cuento-anfitriona', CARPETA)
      await captura(de('Leo'), 'sala-4-cuento', CARPETA)
      assert.equal(await de('Leo').locator('[data-prueba="leer"]').count(), 0, 'solo suena el móvil de la anfitriona')
    }
    await tocarEn(0, 'votar-ya')
    await enTodas(async (p, { nombre }) => {
      await p.locator('button.cu-votable').first().waitFor()
      if (cuento === 1) assert.equal(await p.locator('[data-prueba="leer"]').count(), nombre === 'Ana' ? 1 : 0, 'en el voto solo lee la anfitriona')
      if (cuento === 2 && nombre === 'Hugo') return
      await p.locator('button.cu-votable').first().tap()
      if (cuento === 1 && nombre === 'Leo') await captura(p, 'sala-5-voto', CARPETA)
      await p.locator('[data-prueba="votar"]').tap()
      if (cuento === 1 && nombre === 'Ana') {
        await p.locator('[data-prueba="votado"]').waitFor()
        await captura(p, 'sala-6-votado', CARPETA)
        await p.reload()
        await p.locator('[data-prueba="votado"]').waitFor()
      }
    })
    if (cuento === 2) await tocarEn(0, 'forzar')
    for (const p of paginas) await p.locator('[data-prueba="recuento"] li').first().waitFor()
    if (cuento === 1) await captura(de('Leo'), 'sala-7-resultado', CARPETA)
    await tocarEn(0, 'siguiente')
  }
  for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
})

// El máximo de jugadores en la pantalla pequeña: la sala ya la prueban otros; aquí, lo que ocupa.
await prueba('Cuento disparatado con 12 en un móvil pequeño', {
  jugadores: grupo([4, 4, 2, 3, 2, 4, 3, 2, 4, 3, 2, 4]), ruta: '#/juego/cuento',
}, async ({ pagina, tocar }) => {
  await pagina.setViewportSize({ width: 320, height: 568 })
  await tocar('empezar')
  await captura(pagina, 'pequena-1-pide', CARPETA)
  for (let i = 0; await pagina.locator('[data-prueba="pide"]').count(); i++) {
    await pagina.locator('[data-prueba="palabra"]').fill('electrodoméstico')
    await tocar('listo')
    await pagina.waitForTimeout(30)
  }
  await pagina.locator('[data-prueba="texto"]').waitFor()
  await captura(pagina, 'pequena-2-cuento', CARPETA)
  await tocar('votar-ya')
  await pagina.locator('button.cu-votable').last().tap()
  await captura(pagina, 'pequena-3-voto', CARPETA)
  await tocar('votar')
  await captura(pagina, 'pequena-4-resultado', CARPETA)
})
