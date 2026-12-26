// La plataforma: inicio, jugadores, catálogo, ajustes y una partida que sobrevive a una recarga.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '01-nucleo'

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
  assert.equal(tarjetas.length, 13)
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
