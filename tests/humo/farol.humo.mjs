// El Farol: una partida en un solo móvil y otra en una sala con cuatro pestañas, hasta la clasificación; y una ronda
// con diez jugadores y faroles largos, para ver que todo cabe.
import assert from 'node:assert/strict'
import banco from '../../datos/farol.js'
import { presentar } from '../../js/juegos/farol/motor.js'
import { normalizar } from '../../js/nucleo/texto.js'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '13-farol'
const DATOS = Object.values(banco).flat()

const prueba$ = (pagina, cual) => pagina.locator(`[data-prueba="${cual}"]`)
const tocar = (pagina, cual) => prueba$(pagina, cual).first().tap()

/** La verdad de la pregunta que hay en la pantalla. */
async function verdadDe(pagina) {
  const texto = normalizar(await prueba$(pagina, 'pregunta').innerText())
  const dato = DATOS.find((d) => normalizar(d.p.replace('___', ' ')) === texto)
  assert.ok(dato, `no encuentro la pregunta «${texto}»`)
  return presentar(dato.r)
}

async function escribir(pagina, texto) {
  await prueba$(pagina, 'farol').fill(texto)
  await tocar(pagina, 'enviar')
}

const opcion = (pagina, texto) => pagina.locator('[data-prueba="opcion"]').getByText(texto, { exact: true })

async function votar(pagina, texto) {
  await opcion(pagina, texto).tap()
  await tocar(pagina, 'votar')
}

/** Destapa las cartas una a una hasta la verdad. Devuelve lo que se ha visto: [{ texto, autor, quien }]. */
async function destapar(pagina, alVer = async () => {}) {
  const vistas = []
  for (;;) {
    const texto = await prueba$(pagina, 'carta').innerText()
    const esVerdad = (await prueba$(pagina, 'ganan').count()) > 0
    const autor = esVerdad ? '' : await prueba$(pagina, 'autor').innerText()
    vistas.push({ texto, autor })
    await alVer(vistas.length, esVerdad)
    if (esVerdad) return vistas
    await tocar(pagina, 'siguiente')
    await pagina.waitForFunction((antes) => document.querySelector('[data-prueba="carta"]')?.innerText !== antes, texto)
  }
}

const leerPuntos = (pagina) => pagina.locator('[data-prueba="marcador"] li')
  .evaluateAll((filas) => Object.fromEntries(filas.map((f) => [f.dataset.nombre, Number(f.dataset.puntos)])))

/** El teatro tarda un poco en enseñar de quién era: se espera antes de fotografiar. */
const trasElTeatro = (pagina) => pagina.waitForTimeout(1700)

await prueba('El Farol en un móvil', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/farol' }, async (app) => {
  const { pagina, esperarTexto } = app
  const nombres = ['Ana', 'Leo', 'Maximiliano']
  const turno = async (nombre) => pagina.locator('.cortina', { hasText: nombre }).tap()
  await captura(pagina, 'mesa-1-antesala', CARPETA)
  for (let i = 0; i < 3; i++) await tocar(pagina, 'rondas-menos')
  await tocar(pagina, 'empezar')

  for (let ronda = 1; ronda <= 3; ronda++) {
    let verdad
    for (const nombre of nombres) {
      await turno(nombre)
      verdad = await verdadDe(pagina)
      if (ronda === 1 && nombre === 'Ana') {
        await captura(pagina, 'mesa-2-escribir', CARPETA)
        await escribir(pagina, verdad.toLowerCase())
        await prueba$(pagina, 'era-verdad').waitFor()
        // El campo se vacía en un efecto, después de pintar el aviso: con el equipo cargado tarda, así que se espera.
        await pagina.waitForFunction(() => document.querySelector('[data-prueba="farol"]')?.value === '')
        await captura(pagina, 'mesa-3-era-la-verdad', CARPETA)
        await pagina.reload()
        await turno(nombre)
        await prueba$(pagina, 'era-verdad').waitFor()
      }
      if (ronda === 1 && nombre === 'Leo') await captura(pagina, 'mesa-4-escribir-peque', CARPETA)
      if (nombre === 'Leo' && ronda === 2) await tocar(pagina, 'pasar')
      else await escribir(pagina, `invento de ${nombre}`)
    }
    for (const nombre of nombres) {
      await turno(nombre)
      await prueba$(pagina, 'opcion').first().waitFor()
      assert.ok((await prueba$(pagina, 'opcion').count()) >= 3)
      assert.equal(await opcion(pagina, `Invento de ${nombre}`).count(), 0, 'nadie ve el suyo')
      if (ronda === 1 && nombre === 'Ana') {
        await opcion(pagina, verdad).tap()
        await captura(pagina, 'mesa-5-votar', CARPETA)
      }
      await votar(pagina, nombre === 'Leo' ? 'Invento de Ana' : verdad)
    }
    const vistas = await destapar(pagina, async (n, esVerdad) => {
      if (ronda !== 1) return
      await trasElTeatro(pagina)
      if (esVerdad) await captura(pagina, 'mesa-7-verdad', CARPETA)
      else if (n === 1) await captura(pagina, 'mesa-6-farol', CARPETA)
    })
    assert.equal(vistas.at(-1).texto, verdad)
    assert.match(vistas.at(-2).autor, /Ana/, 'el más votado, justo antes de la verdad')
    await tocar(pagina, 'siguiente')
  }
  await esperarTexto(/¡Gana|¡Empate/)
  await prueba$(pagina, 'podio').waitFor()
  assert.deepEqual(await leerPuntos(pagina), { Ana: 10, Leo: 0, Maximiliano: 6 })
})

await prueba('El Farol en una sala', { sala: true, jugadores: grupo([4, 3, 2, 1]), juego: 'farol' }, async (app) => {
  const { pagina, paginas, tocarEn, de, enTodas } = app
  for (let i = 0; i < 3; i++) await tocarEn(0, 'rondas-menos')
  await tocarEn(0, 'empezar')

  for (let ronda = 1; ronda <= 3; ronda++) {
    for (const p of paginas) await p.getByText(`Ronda ${ronda} de 3`).waitFor()
    const verdad = await verdadDe(pagina)
    await enTodas(async (p, { nombre }) => {
      if (ronda === 2 && nombre === 'Hugo') return // se queda sin escribir: la anfitriona sigue sin esperar
      if (ronda === 1 && nombre === 'Hugo') {
        await escribir(p, verdad)
        await prueba$(p, 'era-verdad').waitFor()
        await p.waitForFunction(() => document.querySelector('[data-prueba="farol"]')?.value === '')
      }
      if (ronda === 1 && nombre === 'Ana') await captura(p, 'sala-1-escribir', CARPETA)
      // Leo y Maximiliano escriben lo mismo.
      await escribir(p, ronda === 1 && (nombre === 'Leo' || nombre === 'Maximiliano') ? 'una berenjena azul' : `invento de ${nombre}`)
      if (ronda === 1 && nombre === 'Ana') {
        await prueba$(p, 'hechos').waitFor()
        await captura(p, 'sala-2-esperando', CARPETA)
        await p.reload()
        await prueba$(p, 'hechos').waitFor()
      }
    })
    if (ronda === 2) await tocarEn(0, 'forzar')

    for (const p of paginas) await prueba$(p, 'opcion').first().waitFor()
    if (ronda === 1) {
      await captura(de('Leo'), 'sala-3-votar', CARPETA)
      assert.equal(await opcion(de('Leo'), 'Una berenjena azul').count(), 0)
      assert.equal(await opcion(de('Maximiliano'), 'Una berenjena azul').count(), 0)
      assert.equal(await opcion(de('Ana'), 'Una berenjena azul').count(), 1)
    }
    await enTodas(async (p, { nombre }) => {
      if (ronda === 2 && nombre === 'Hugo') return
      const pica = ronda === 1 && (nombre === 'Ana' || nombre === 'Hugo')
      await votar(p, pica ? 'Una berenjena azul' : verdad)
      if (ronda === 1 && nombre === 'Leo') {
        await prueba$(p, 'votado').waitFor()
        await captura(p, 'sala-4-votado', CARPETA)
      }
    })
    if (ronda === 2) await tocarEn(0, 'forzar')

    for (const p of paginas) await prueba$(p, 'carta').waitFor()
    assert.equal(await prueba$(de('Leo'), 'siguiente').count(), 0, 'solo pasa de carta quien dirige')
    const vistas = await destapar(pagina, async (n, esVerdad) => {
      if (ronda !== 1) return
      const leo = de('Leo')
      await leo.waitForFunction((t) => document.querySelector('[data-prueba="carta"]')?.innerText === t,
        await prueba$(pagina, 'carta').innerText())
      await trasElTeatro(leo)
      if (esVerdad) await captura(leo, 'sala-6-verdad', CARPETA)
      else if (await leo.getByText('berenjena').count()) await captura(leo, 'sala-5-farol-de-dos', CARPETA)
    })
    if (ronda === 1) assert.match(vistas.find((v) => v.texto === 'Una berenjena azul').autor, /Leo y Maximiliano/)
    await tocarEn(0, 'siguiente')
  }

  for (const p of paginas) {
    await prueba$(p, 'podio').waitFor()
    assert.deepEqual(await leerPuntos(p), { Ana: 4, Leo: 8, Maximiliano: 8, Hugo: 3 })
  }
  await captura(de('Hugo'), 'sala-7-final', CARPETA)
})

await prueba('El Farol con diez jugadores', { jugadores: grupo([4, 4, 4, 4, 4, 4, 4, 4, 4, 4]), ruta: '#/juego/farol' }, async (app) => {
  const { pagina } = app
  const largo = (i) => `Ceremonia antiquísima de los pescadores que celebraban la marea número ${i}`.slice(0, 80)
  await tocar(pagina, 'empezar')
  for (let i = 0; i < 10; i++) {
    await tocar(pagina, 'cortina')
    if (i === 2) await captura(pagina, 'diez-1-escribir', CARPETA)
    await escribir(pagina, largo(i))
  }
  for (let i = 0; i < 10; i++) {
    await tocar(pagina, 'cortina')
    await prueba$(pagina, 'opcion').first().waitFor()
    if (i === 2) {
      assert.equal(await prueba$(pagina, 'opcion').count(), 10)
      await captura(pagina, 'diez-2-votar', CARPETA)
    }
    // Casi todos pican en el farol de Maximiliano.
    await votar(pagina, i === 2 ? largo(0) : largo(2))
  }
  await destapar(pagina, async (n, esVerdad) => {
    if (n !== 10 && !esVerdad) return
    await trasElTeatro(pagina)
    await captura(pagina, esVerdad ? 'diez-4-verdad' : 'diez-3-farol-con-nueve', CARPETA)
  })
})
