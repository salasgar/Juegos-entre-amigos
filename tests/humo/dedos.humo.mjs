// Dedos rápidos: partidas enteras en modo mesa. Los dedos se simulan con eventos de puntero, todos a la vez.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '06-dedos'

const estadoGuardado = (pagina) => pagina.evaluate(() => JSON.parse(localStorage.getItem('ja.partida'))?.estado)

/** Lanza `tipo` (pointerdown o pointerup) a la vez en las zonas de esos jugadores. */
const dedos = (pagina, tipo, ids) => pagina.evaluate(([que, quienes]) => {
  for (const id of quienes) {
    const zona = document.querySelector(`[data-prueba="zona-${id}"]`)
    zona?.dispatchEvent(new PointerEvent(que, { bubbles: true, pointerId: 100 + Number(id.slice(1)), pointerType: 'touch' }))
  }
}, [tipo, ids])

/** Juega la ronda en curso como sea que toque y deja la pantalla de resultado. */
async function jugarRonda(app, ids, { capturas, vistas }) {
  const { pagina, adelantar } = app
  await pagina.locator('[data-fase="anuncio"]').waitFor()
  const { prueba: cual } = await estadoGuardado(pagina)
  const nueva = !vistas.has(cual)
  vistas.add(cual)
  const foto = async (nombre) => { if (capturas && nueva) await captura(pagina, `${capturas}-${cual}-${nombre}`, CARPETA) }
  await foto('1-anuncio')
  await adelantar(3100)
  await pagina.locator('[data-fase="juego"]').waitFor()
  const { params } = await estadoGuardado(pagina)
  const [primero, ...resto] = ids

  if (cual === 'semaforo') {
    await foto('2-rojo')
    await dedos(pagina, 'pointerdown', [ids.at(-1)]) // se adelanta
    await adelantar(params.espera + 100)
    await pagina.locator('[data-prueba="verde"]').first().waitFor()
    await foto('3-verde')
    await dedos(pagina, 'pointerdown', ids.slice(0, -1))
  } else if (cual === 'cuenta') {
    await foto('2-contando')
    await adelantar(2500)
    await foto('3-ciegas')
    await adelantar(2300)
    await dedos(pagina, 'pointerdown', ids)
  } else if (cual === 'intruso' || cual === 'verdad') {
    await adelantar(params.inicios[0] + 100)
    await foto('2-antes')
    await dedos(pagina, 'pointerdown', [ids.at(-1)])
    await adelantar(params.inicios[params.buena] - params.inicios[0] + 100)
    await foto('3-ahora')
    await dedos(pagina, 'pointerdown', ids.slice(0, -1))
  } else if (cual === 'machaca') {
    for (let i = 0; i < 6; i++) await dedos(pagina, 'pointerdown', i % 2 ? ids : [primero])
    await foto('2-tocando')
    await pagina.locator(`[data-prueba="zona-${primero}"] [data-prueba="cuantos"]`, { hasText: /^6$/ }).waitFor()
    await adelantar(5300)
  } else {
    await foto('2-pon-el-dedo')
    await dedos(pagina, 'pointerdown', ids)
    await adelantar(500)
    await foto('3-aguanta')
    await dedos(pagina, 'pointerup', resto.slice(0, -1).concat(primero))
    await foto('4-suelto')
    await adelantar(params.total) // a quien queda se le rebosa
  }
  await adelantar(1200)
  await pagina.locator('[data-prueba="ganador"]').waitFor()
  await adelantar(1100)
  await foto('5-resultado')
  return cual
}

async function partida(app, jugadores, { capturas, rondas }) {
  const { pagina, tocar, esperarTexto } = app
  const ids = jugadores.map((j) => j.id)
  const vistas = new Set()
  await tocar('empezar')
  for (let r = 1; r <= rondas; r++) {
    await jugarRonda(app, ids, { capturas, vistas })
    await tocar('siguiente')
  }
  await esperarTexto(/¡Gana|¡Empate/)
  await pagina.locator('[data-prueba="marcador"]').waitFor()
  return vistas
}

const tres = grupo([4, 1, 2])
await prueba('Dedos rápidos, 3 jugadores', { jugadores: tres, ruta: '#/juego/dedos', reloj: true }, async (app) => {
  const { pagina, tocar } = app
  await captura(pagina, '3-antesala', CARPETA)
  for (let i = 0; i < 4; i++) await tocar('rondas-mas') // 12 rondas: las seis pruebas, dos veces
  const vistas = await partida(app, tres, { capturas: '3', rondas: 12 })
  assert.equal(vistas.size, 6)
  await captura(pagina, '3-final', CARPETA)
})

const seis = grupo([4, 4, 1, 2, 3, 4])
await prueba('Dedos rápidos, 6 jugadores', { jugadores: seis, ruta: '#/juego/dedos', reloj: true }, async (app) => {
  const vistas = await partida(app, seis, { capturas: '6', rondas: 8 })
  assert.equal(vistas.size, 5)
  assert.ok(!vistas.has('suelta'))
})

const dos = grupo([1, 4])
await prueba('Dedos rápidos, 2 jugadores y recarga a mitad', { jugadores: dos, ruta: '#/juego/dedos', reloj: true }, async (app) => {
  const { pagina, tocar, adelantar } = app
  await tocar('empezar')
  await adelantar(3100)
  await pagina.locator('[data-fase="juego"]').waitFor()
  await pagina.reload()
  await pagina.locator('[data-fase="juego"]').waitFor()
  await adelantar(20_000) // nadie toca: acaba sola (en «Suelta a tiempo», tras esperar los dedos)
  await adelantar(10_000)
  await pagina.locator('[data-prueba="ganador"]').waitFor()
  await adelantar(1100)
  await pagina.reload()
  await pagina.locator('[data-prueba="ganador"]').waitFor()
})

// Con dos y cuatro jugadores, las pantallas; y en un móvil pequeño.
for (const [n, niveles] of [[2, [1, 4]], [4, [4, 1, 2, 3]], [5, [1, 2, 3, 4, 4]]]) {
  const jugadores = grupo(niveles)
  await prueba(`Dedos rápidos, ${n} jugadores en 320×568`, { jugadores, ruta: '#/juego/dedos', reloj: true }, async (app) => {
    await app.pagina.setViewportSize({ width: 320, height: 568 })
    await partida(app, jugadores, { capturas: `${n}p`, rondas: 8 })
  })
}
