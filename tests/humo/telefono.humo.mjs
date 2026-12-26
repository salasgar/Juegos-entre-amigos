// Teléfono loco: una partida en un solo móvil (con diez jugadores) y otra en una sala con cuatro pestañas.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '10-telefono'
const LIENZO = '[data-prueba="lienzo"]'
const CAMPO = '[data-prueba="descripcion"]'

/** Unos trazos de colores con el ratón. `cuantos` rayas. */
async function dibujar(pagina, cuantos = 3) {
  const lienzo = pagina.locator(LIENZO)
  await lienzo.scrollIntoViewIfNeeded()
  const { x, y, width: w, height: h } = await lienzo.boundingBox()
  const rayas = [[[0.15, 0.2], [0.5, 0.75], [0.85, 0.2]], [[0.3, 0.35], [0.7, 0.35]], [[0.2, 0.85], [0.8, 0.85], [0.8, 0.6]]]
  for (let i = 0; i < cuantos; i++) {
    await pagina.locator(`[data-prueba="color-${(i * 2 + 1) % 8}"]`).tap()
    const [primero, ...resto] = rayas[i % rayas.length]
    await pagina.mouse.move(x + primero[0] * w, y + primero[1] * h)
    await pagina.mouse.down()
    for (const [a, b] of resto) await pagina.mouse.move(x + a * w, y + b * h, { steps: 6 })
    await pagina.mouse.up()
  }
}

const trazos = (pagina) => pagina.locator(LIENZO).getAttribute('data-trazos')

/** Espera a que haya algo que hacer y dice qué: 'dibujo' o 'texto'. */
async function queToca(pagina) {
  await pagina.locator(`${LIENZO}, ${CAMPO}`).first().waitFor()
  return (await pagina.locator(LIENZO).count()) ? 'dibujo' : 'texto'
}

const tocar = (pagina, cual) => pagina.locator(`[data-prueba="${cual}"]`).first().tap()

await prueba('Teléfono loco en un móvil con diez jugadores',
  { jugadores: grupo([4, 1, 2, 3, 4, 1, 2, 3, 4, 2]), ruta: '#/juego/telefono', reloj: true }, async (app) => {
    const { pagina, adelantar, esperarTexto } = app
    await captura(pagina, 'mesa-1-antesala', CARPETA)
    await tocar(pagina, 'rondas-menos')
    await tocar(pagina, 'empezar')

    for (let paso = 1; paso <= 8; paso++) {
      await pagina.locator('[data-prueba="cortina"]').tap()
      await esperarTexto(`Paso ${paso} de 8`)
      const toca = await queToca(pagina)
      assert.equal(toca, paso % 2 ? 'dibujo' : 'texto')
      if (toca === 'dibujo') {
        if (paso === 1) {
          await captura(pagina, 'mesa-2-dibujar-vacio', CARPETA)
          await dibujar(pagina)
          assert.equal(await trazos(pagina), '3')
          await tocar(pagina, 'deshacer')
          assert.equal(await trazos(pagina), '2')
          await tocar(pagina, 'borrar')
          assert.equal(await trazos(pagina), '0')
          await tocar(pagina, 'deshacer') // borrar también se deshace
          assert.equal(await trazos(pagina), '2')
          await tocar(pagina, 'grosor-1')
          await dibujar(pagina, 1)
          await captura(pagina, 'mesa-3-dibujar', CARPETA)
          await pagina.setViewportSize({ width: 320, height: 568 })
          await captura(pagina, 'mesa-3b-dibujar-pequeno', CARPETA)
          await pagina.setViewportSize({ width: 390, height: 844 })
          await pagina.reload() // el dibujo a medias sigue ahí
          await pagina.locator('[data-prueba="cortina"]').tap()
          assert.equal(await trazos(pagina), '3')
          await tocar(pagina, 'listo')
        } else {
          await dibujar(pagina, 2)
          if (paso === 3) await adelantar(110_000) // se acaba el tiempo: vale el dibujo a medias
          else await tocar(pagina, 'listo')
        }
      } else {
        if (paso === 2) await captura(pagina, 'mesa-4-escribir', CARPETA)
        if (paso !== 4) await pagina.locator(CAMPO).fill(`Un señor muy despistado buscando sus gafas, número ${paso}`)
        await tocar(pagina, 'listo')
      }
    }

    await esperarTexto('La frase del principio')
    for (let i = 0; i < 8; i++) await tocar(pagina, 'siguiente')
    const cadena = pagina.locator('[data-prueba="cadena"] li')
    assert.equal(await cadena.count(), 9)
    assert.equal(await cadena.nth(3).locator('svg').getAttribute('data-trazos'), '2', 'el dibujo del tiempo agotado')
    await pagina.waitForTimeout(1500) // que acabe de desplazarse hasta lo último
    await captura(pagina, 'mesa-5-final', CARPETA)
    await tocar(pagina, 'siguiente')
    await captura(pagina, 'mesa-6-voto', CARPETA)
    await tocar(pagina, 'corazon-2')
    await captura(pagina, 'mesa-7-voto-elegido', CARPETA)
    await tocar(pagina, 'votar')
    await pagina.locator('[data-prueba="corazones"]').waitFor()
    await captura(pagina, 'mesa-8-corazones', CARPETA)
    await tocar(pagina, 'seguir')
    await pagina.locator('[data-prueba="podio"]').waitFor()
    await captura(pagina, 'mesa-9-final-clasificacion', CARPETA)
  })

await prueba('Teléfono loco en una sala', { sala: true, jugadores: grupo([4, 1, 2, 3]), juego: 'telefono', reloj: true }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas, adelantar } = app
  await tocarEn(0, 'propias')
  await captura(pagina, 'sala-1-vestibulo', CARPETA)
  await tocarEn(0, 'empezar')

  // Cada uno escribe su frase; Hugo no, y la anfitriona no le espera.
  await enTodas(async (p, { nombre }) => {
    await p.locator('[data-prueba="frase"]').waitFor()
    if (nombre === 'Leo') await captura(p, 'sala-2-frase-peque', CARPETA)
    if (nombre === 'Hugo') return
    await p.locator('[data-prueba="frase"]').fill(`Un cocodrilo en patines de ${nombre}`)
    await tocar(p, 'listo')
  })
  await captura(pagina, 'sala-3-esperando', CARPETA)
  await tocarEn(0, 'forzar')
  await adelantar(6000)

  for (let paso = 1; paso <= 4; paso++) {
    for (const p of paginas) await p.getByText(`Paso ${paso} de 4`).waitFor()
    await enTodas(async (p, { nombre }) => {
      const toca = await queToca(p)
      assert.equal(toca, paso % 2 ? 'dibujo' : 'texto')
      if (toca === 'dibujo') {
        await dibujar(p, nombre === 'Ana' ? 3 : 2)
        if (paso === 1 && nombre === 'Leo') await captura(p, 'sala-4-dibujar-peque', CARPETA)
        if (paso === 3 && nombre === 'Maximiliano') await captura(p, 'sala-7-dibujar-desde-texto', CARPETA)
        if (paso === 3 && nombre === 'Hugo') return // no le da a «Listo»
        if (paso === 1 && nombre === 'Leo') { // recarga a medias: sigue en su sitio y con su dibujo
          await p.reload()
          await p.locator(LIENZO).waitFor()
          assert.equal(await trazos(p), '2')
        }
      } else {
        if (paso === 2 && nombre === 'Leo') await captura(p, 'sala-5-escribir-peque', CARPETA)
        await p.locator(CAMPO).fill(`Un gato muy raro según ${nombre}`)
        if (paso === 4 && nombre === 'Ana') return // a medias: lo manda el reloj
      }
      await tocar(p, 'listo')
      if (paso === 1 && nombre === 'Ana') await captura(p, 'sala-6-espera-paso', CARPETA)
    })
    if (paso === 3) await tocarEn(0, 'forzar')
    if (paso === 3) await adelantar(6000)
    if (paso === 4) await adelantar(61_000)
  }

  for (let cadena = 1; cadena <= 4; cadena++) {
    for (const p of paginas) await p.getByText(`Cadena ${cadena} de 4`).waitFor()
    for (let i = 0; i < 4; i++) await tocarEn(0, 'siguiente')
    for (const p of paginas) await p.locator('[data-prueba="cadena"] li:nth-child(5)').waitFor()
    if (cadena === 1) {
      await captura(pagina, 'sala-8-final-anfitriona', CARPETA)
      await captura(de('Leo'), 'sala-9-final', CARPETA)
      // Los tres dibujos y textos han llegado, también lo que estaba a medias.
      const textos = await pagina.locator('[data-prueba="cadena"] li[data-tipo="texto"] p').allInnerTexts()
      assert.ok(textos.every((t) => t.includes('Un gato muy raro')), textos.join(' / '))
    }
    await tocarEn(0, 'siguiente')
    await enTodas(async (p, { nombre }) => {
      await p.getByText('Dale un ❤️').waitFor()
      if (cadena === 2 && nombre === 'Hugo') return
      const boton = p.locator('.tl-corazon').first()
      await boton.tap()
      if (cadena === 1 && nombre === 'Ana') await captura(p, 'sala-10-voto', CARPETA)
      await tocar(p, 'votar')
    })
    if (cadena === 2) await tocarEn(0, 'forzar')
    for (const p of paginas) await p.locator('[data-prueba="corazones"]').waitFor()
    if (cadena === 1) await captura(de('Leo'), 'sala-11-corazones', CARPETA)
    await tocarEn(0, 'seguir')
  }

  for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
  await captura(de('Hugo'), 'sala-12-clasificacion', CARPETA)
})
