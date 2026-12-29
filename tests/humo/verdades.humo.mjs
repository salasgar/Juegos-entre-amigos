// Dos verdades y una trola: en un móvil y en una sala.
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '37-verdades'
const COSAS = {
  Ana: ['He dormido en un faro', 'De pequeña tuve una tortuga que se llamaba Velocidad', 'Una vez gané un concurso de tortillas con seiscientos participantes'],
  Leo: ['Sé silbar con los dedos', 'No me gusta el queso', 'He montado en camello'],
  Maximiliano: ['Tengo un primo en Australia', 'Me sé todas las capitales de Europa', 'He salido en la tele'],
}
const escribir = async (pagina, nombre, antes) => {
  const [a, b, c] = COSAS[nombre]
  await pagina.locator('[data-prueba="verdad-1"]').fill(a)
  await pagina.locator('[data-prueba="verdad-2"]').fill(b)
  await pagina.locator('[data-prueba="trola"]').fill(c)
  await antes?.()
  await pagina.locator('[data-prueba="escribir"]').tap()
}

await Promise.all([
  prueba('Dos verdades y una trola, en un móvil', { jugadores: grupo([4, 3, 2]), ruta: '#/juego/verdades' }, async ({ pagina, tocar }) => {
    await tocar('empezar')
    for (const nombre of ['Ana', 'Leo', 'Maximiliano']) {
      await tocar('cortina')
      await escribir(pagina, nombre, nombre === 'Ana' ? () => captura(pagina, '1-escribir', CARPETA) : null)
    }
    for (let r = 1; r <= 3; r++) {
      await pagina.locator('[data-prueba="ver"]').waitFor()
      if (r === 1) {
        await pagina.reload()
        await captura(pagina, '2-votar', CARPETA)
      }
      await tocar('ver')
      await pagina.locator('.selector-jugador button').first().tap()
      if (r === 1) await captura(pagina, '3-apuntar', CARPETA)
      await tocar('aciertan')
      await pagina.locator('[data-prueba="reparto"]').waitFor()
      if (r === 1) await captura(pagina, '4-resultado', CARPETA)
      await tocar('seguir')
    }
    await pagina.locator('[data-prueba="podio"]').waitFor()
  }),
  prueba('Dos verdades y una trola, en una sala', { sala: true, jugadores: grupo([4, 3, 2]), juego: 'verdades' }, async ({ paginas, tocarEn, enTodas }) => {
    await tocarEn(0, 'empezar')
    await enTodas((p, { nombre }) => escribir(p, nombre))
    for (let r = 1; r <= 3; r++) {
      // Antes de votar, quién es quién: con el último voto cambia la pantalla de todos.
      const votan = []
      for (const p of paginas) {
        await p.getByText(`${r} de 3`).or(p.getByText('Te están juzgando')).first().waitFor()
        if (!(await p.getByText('Te están juzgando').isVisible())) votan.push(p)
      }
      for (const [i, p] of votan.entries()) {
        await p.locator('[data-prueba="frase-1"]').tap()
        if (r === 1 && i === 0) await captura(p, '5-sala-votar', CARPETA)
        await p.locator('[data-prueba="votar"]').tap()
      }
      for (const p of paginas) await p.locator('[data-prueba="reparto"]').waitFor()
      if (r === 1) await captura(paginas[1], '6-sala-resultado', CARPETA)
      await tocarEn(0, 'seguir')
    }
    for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
  }),
])
