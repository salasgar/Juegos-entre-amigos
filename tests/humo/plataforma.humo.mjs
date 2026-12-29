// La plataforma: inicio, jugadores, catálogo, ajustes y una partida que sobrevive a una recarga.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '01-nucleo'
const EDADES = '30-edades'

await prueba('Plataforma: del inicio al catálogo', {}, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  await captura(pagina, 'inicio', CARPETA)
  await tocar('un-movil')
  await captura(pagina, 'jugadores-vacio', CARPETA)

  for (const [nombre, edad] of [['Ana', '40'], ['Leo', '5'], ['Maximiliano', '9'], ['Abuela', '']]) {
    await pagina.locator('[data-prueba="nombre"]').fill(nombre)
    await pagina.locator('[data-prueba="edad"]').fill(edad)
    await tocar('anadir')
  }
  const niveles = () => pagina.locator('.grupo [data-prueba="nivel"]').allInnerTexts()
  const nombres = () => pagina.locator('.grupo li').evaluateAll((l) => l.map((x) => x.dataset.nombre))
  assert.deepEqual((await niveles()).map((t) => t.replace(/[^\p{L}]/gu, '')), ['Adultos', 'Peques', 'Niños', 'Adultos'])

  // Subir el nivel de Leo con un toque, y ponerlo el primero.
  await tocar('[data-nombre="Leo"] [data-prueba="nivel"]')
  assert.match((await niveles())[1], /Niños/)
  await tocar('[data-nombre="Leo"] [data-prueba="subir"]')
  assert.deepEqual(await nombres(), ['Leo', 'Ana', 'Maximiliano', 'Abuela'])
  await captura(pagina, 'jugadores', CARPETA)

  // Cambiar a la abuela y quitarla.
  await tocar('[data-nombre="Abuela"] [data-prueba="editar"]')
  await pagina.locator('[data-prueba="editar-nombre"]').fill('Abuela Pilar')
  await captura(pagina, 'editor', CARPETA)
  await tocar('hecho')
  assert.deepEqual((await nombres())[3], 'Abuela Pilar')
  await tocar('[data-nombre="Abuela Pilar"] [data-prueba="editar"]')
  await tocar('quitar')
  assert.equal((await nombres()).length, 3)

  await tocar('elegir-juego')
  await pagina.locator('[data-prueba="juego-cinco-segundos"]:enabled').waitFor()
  await pagina.waitForTimeout(400) // que acaben de comprobarse los demás
  await captura(pagina, 'catalogo', CARPETA)
  const tarjetas = await pagina.locator('.tarjeta-juego').evaluateAll((l) => l.map((x) => ({ id: x.dataset.prueba, motivo: x.dataset.motivo, no: x.disabled })))
  assert.equal(tarjetas.length, 23)
  for (const t of tarjetas) assert.equal(t.no, t.motivo !== '', `${t.id}: ${t.motivo}`)

  await tocar('juego-cinco-segundos')
  await esperarTexto('Cómo se juega')
})

await prueba('Plataforma: ajustes', { jugadores: grupo([4, 2]), ruta: '#/ajustes' }, async (app) => {
  const { pagina, tocar } = app
  await tocar('sonido')
  assert.equal(await pagina.locator('[data-prueba="sonido"]').getAttribute('aria-checked'), 'false')
  await tocar('tema-claro')
  assert.equal(await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(251, 247, 240)')
  await tocar('tema-oscuro')
  assert.equal(await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(20, 18, 43)')
  await tocar('tema-auto')
  await captura(pagina, 'ajustes', CARPETA)
  await pagina.reload()
  assert.equal(await pagina.locator('[data-prueba="sonido"]').getAttribute('aria-checked'), 'false', 'se recuerda al recargar')
  await tocar('borrar-datos')
  await captura(pagina, 'confirmar', CARPETA)
  await tocar('confirmar-si')
  await tocar('un-movil')
  await app.esperarTexto('Añade a todos los que vais a jugar')
})

await prueba('Plataforma: recargar, salir y seguir a mitad de partida', { jugadores: grupo([4, 3]), ruta: '#/juego/cinco-segundos' }, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  await tocar('empezar')
  await tocar('comenzar')
  await tocar('parar')
  await tocar('si')
  await esperarTexto('¡Punto para Ana!')
  await pagina.reload()
  await esperarTexto('¡Punto para Ana!')
  await tocar('ayuda')
  await captura(pagina, 'ayuda', CARPETA)
  await tocar('cerrar-ayuda')
  await tocar('salir')
  await tocar('confirmar-si')
  await esperarTexto('Hay una partida a medias')
  await captura(pagina, 'inicio-con-partida', CARPETA)
  await tocar('seguir')
  await esperarTexto('¡Punto para Ana!')
  await tocar('salir')
  await tocar('confirmar-si')
  await tocar('descartar')
  await tocar('confirmar-si')
  await pagina.locator('[data-prueba="seguir"]').waitFor({ state: 'detached' })
})

await prueba('Plataforma: doce jugadores y pantalla pequeña', { jugadores: grupo([4, 1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3]), ruta: '#/jugadores' }, async (app) => {
  const { pagina, tocar } = app
  await captura(pagina, 'jugadores-12', CARPETA)
  await tocar('elegir-juego')
  await pagina.locator('[data-prueba="juego-cinco-segundos"]:enabled').waitFor()
  await tocar('juego-cinco-segundos')
  await tocar('empezar')
  await captura(pagina, 'cs-turno-12', CARPETA)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await captura(pagina, 'cs-turno-12-pequena', CARPETA)
  await pagina.goto(app.url + '#/')
  await captura(pagina, 'inicio-pequena', CARPETA)
})

// Para qué edades es cada juego: la etiqueta del catálogo y el aviso, que no impide empezar.
const etiquetaDe = (pagina, id) => pagina.locator(`[data-prueba="juego-${id}"]`).getByText(/Desde \d años/).innerText().then((t) => t.match(/Desde \d años/)[0])

await prueba('Plataforma: el aviso de edad con un peque', { jugadores: grupo([4, 1, 2]), ruta: '#/catalogo' }, async (app) => {
  const { pagina, tocar, esperarTexto } = app
  const aviso = pagina.locator('[data-prueba="aviso-edad"]')
  await pagina.locator('[data-prueba="juego-impostor"]:enabled').waitFor()
  assert.equal(await etiquetaDe(pagina, 'impostor'), 'Desde 7 años')
  assert.equal(await etiquetaDe(pagina, 'basta'), 'Desde 4 años', '¡Basta! en mesa')
  await pagina.locator('[data-prueba="juego-impostor"]').scrollIntoViewIfNeeded()
  await captura(pagina, 'catalogo-edades', EDADES)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await captura(pagina, 'catalogo-edades-pequena', EDADES)

  await tocar('juego-impostor')
  await aviso.waitFor()
  assert.match(await aviso.innerText(), /desde 7 años\. Leo puede formar equipo/)
  await captura(pagina, 'antesala-aviso-pequena', EDADES)
  await pagina.setViewportSize({ width: 390, height: 844 })
  await captura(pagina, 'antesala-aviso', EDADES)
  await tocar('empezar') // solo avisa
  await esperarTexto('Pasa el móvil a')

  await pagina.goto(app.url + '#/juego/patata')
  await pagina.locator('[data-prueba="empezar"]').waitFor()
  assert.equal(await aviso.count(), 0, 'un juego desde 4 años no avisa')
})

await prueba('Plataforma: sin peques no hay aviso', { jugadores: grupo([4, 3, 2]), ruta: '#/juego/impostor' }, async ({ pagina }) => {
  await pagina.locator('[data-prueba="empezar"]').waitFor()
  assert.equal(await pagina.locator('[data-prueba="aviso-edad"]').count(), 0)
})

await prueba('Plataforma: el aviso de edad en una sala', { sala: true, jugadores: grupo([4, 1, 2]), juego: 'basta' }, async (app) => {
  const { pagina, paginas, de, tocarEn } = app
  for (const p of paginas) {
    const aviso = p.locator('[data-prueba="aviso-edad"]')
    await aviso.waitFor()
    assert.match(await aviso.innerText(), /desde 7 años\. Leo puede formar equipo .*quien ha creado la sala/s)
  }
  await captura(pagina, 'sala-aviso-anfitriona', EDADES)
  await captura(de('Maximiliano'), 'sala-aviso-invitado', EDADES)
  await pagina.setViewportSize({ width: 320, height: 568 })
  await tocarEn(0, 'elegir-juego')
  await pagina.locator('[data-prueba="juego-basta"]:enabled').waitFor()
  assert.equal(await etiquetaDe(pagina, 'basta'), 'Desde 7 años', '¡Basta! en sala')
  await pagina.locator('[data-prueba="juego-basta"]').scrollIntoViewIfNeeded()
  await captura(pagina, 'sala-catalogo-pequena', EDADES)
  await tocarEn(0, 'juego-basta')
  await tocarEn(0, 'empezar') // solo avisa
  for (const p of paginas) await p.locator('[data-prueba="juego-elegido"]').waitFor({ state: 'detached' })
})

await prueba('Plataforma: el aviso de sala se ve en una pantalla pequeña',
  { sala: true, ventana: { width: 320, height: 568 }, jugadores: grupo([4, 1, 2]), juego: 'impostor' }, async ({ paginas }) => {
    for (const p of paginas) { // se asoma solo: sin desplazar nada, está entero a la vista
      await p.waitForFunction(() => {
        const a = document.querySelector('[data-prueba="aviso-edad"]')?.getBoundingClientRect()
        const pie = document.querySelector('.pie')?.getBoundingClientRect()
        return a && a.top >= 0 && a.bottom <= (pie?.top ?? innerHeight) + 1
      })
    }
    await captura(paginas[0], 'sala-aviso-anfitriona-pequena', EDADES)
    await captura(paginas[1], 'sala-aviso-peque-pequena', EDADES)
  })

await prueba('Plataforma: en sala sin peques no hay aviso', { sala: true, jugadores: grupo([4, 3, 2]), juego: 'impostor' }, async ({ paginas }) => {
  for (const p of paginas) assert.equal(await p.locator('[data-prueba="aviso-edad"]').count(), 0)
})

// Un juego de mentira con lo que Cinco Segundos no usa: pantallas privadas con cortina, un tiempo que empieza al
// destaparla, pantalla completa y otra unidad en la clasificación.
const JUGUETE = `
  import { Boton, Cuerpo, html, Pie, TextoGrande } from '../../ui/componentes.js'
  const motor = {
    id: 'impostor',
    opcionesPorDefecto: () => ({}),
    crear: ({ jugadores }) => ({ ids: jugadores.map((j) => j.id), secretos: {}, fin: null, visto: false }),
    aQuienToca: (e) => { const id = e.ids.find((x) => !(x in e.secretos)); return id ? { id, privado: true } : null },
    aplicar(e, a, ctx) {
      const toca = motor.aQuienToca(e)?.id ?? null
      if (a.tipo === 'destapar' && a.de === toca) return { ...e, fin: ctx.ahora + 60000 }
      if (a.tipo === 'elegir' && toca && a.de === toca) return { ...e, fin: null, secretos: { ...e.secretos, [toca]: a.n } }
      if (a.tipo === 'tarde' && e.fin && ctx.ahora >= e.fin) return { ...e, fin: null, secretos: { ...e.secretos, [toca]: 0 } }
      if (a.tipo === 'ver' && !toca) return { ...e, visto: true }
      return e
    },
    vistaDe: (e, id) => ({ final: !motor.aQuienToca(e), mio: id }),
    plazo: (e) => (e.fin ? { fin: e.fin, accion: { tipo: 'tarde' } } : null),
    terminado: (e) => e.visto,
    puntuaciones: (e) => e.secretos,
    unidad: () => ['título', 'títulos'],
  }
  const Vista = ({ vista, yo, enviar }) => vista.final
    ? html\`<\${Boton} alTocar=\${() => enviar({ tipo: 'ver' })} prueba="ver">Ver el final<//>\`
    : html\`<\${Cuerpo} centrado><\${TextoGrande}>Secreto de \${yo.nombre}<//><//>
        <\${Pie}><\${Boton} alTocar=\${() => enviar({ tipo: 'elegir', n: yo.nivel })} prueba="elegir">Elegir<//><//>\`
  export { motor, Vista }
  export const reglas = ['De mentira.']
  export const pantallaCompleta = (vista) => vista.final`

await prueba('Plataforma: cortina, tiempo privado y pantalla completa',
  { jugadores: grupo([4, 1, 2]), ruta: '#/juego/impostor', reloj: true, juegos: { impostor: JUGUETE } }, async (app) => {
    const { pagina, tocar, esperarTexto, adelantar } = app
    await tocar('empezar')
    await esperarTexto('Pasa el móvil a')
    await captura(pagina, 'cortina', CARPETA)
    await adelantar(70_000) // con la cortina puesta no corre el tiempo
    await tocar('cortina')
    await esperarTexto('Secreto de Ana')
    await pagina.reload()
    await tocar('cortina') // al recargar, vuelve a taparse
    await tocar('elegir')
    await tocar('cortina')
    await esperarTexto('Secreto de Leo')
    await adelantar(61_000) // se le acaba el tiempo y pasa al siguiente
    await tocar('cortina')
    await esperarTexto('Secreto de Maximiliano')
    await tocar('elegir')
    await captura(pagina, 'pantalla-completa', CARPETA)
    assert.equal(await pagina.locator('.cabecera').count(), 0)
    await tocar('salir')
    await tocar('confirmar-no')
    await tocar('ver')
    await esperarTexto('¡Gana Ana!')
    await esperarTexto('4 títulos')
  })
