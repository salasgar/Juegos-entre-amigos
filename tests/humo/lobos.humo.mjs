// Noche de lobos: en un móvil gana el pueblo (se echa al lobo el primer día); en una sala ganan los lobos.
import assert from 'node:assert/strict'
import { captura, grupo, prueba } from './arnes.mjs'

const CARPETA = '40-lobos'
const primeroLibre = (pagina) => pagina.locator('.selector-jugador button:not([disabled])').first().tap()

await Promise.all([
  prueba('Noche de lobos, en un móvil', { jugadores: grupo([4, 3, 2, 4, 3]), ruta: '#/juego/lobos' }, async ({ pagina, tocar, esperarTexto }) => {
    await captura(pagina, '1-antesala', CARPETA)
    await tocar('empezar')
    let lobo
    for (let i = 1; i <= 5; i++) {
      await tocar('cortina')
      const papel = await pagina.locator('[data-prueba="papel"]').getAttribute('data-papel')
      if (papel === 'lobo') lobo = `jugador-j${i}`
      await primeroLibre(pagina)
      await captura(pagina, `2-noche-${papel}`, CARPETA)
      await tocar('elegir')
      await pagina.locator('[data-prueba="listo"]').waitFor()
      if (papel === 'vidente') await captura(pagina, '3-vidente', CARPETA)
      await tocar('listo')
    }
    await esperarTexto('¡Está todo el mundo!')
    await captura(pagina, '4-amanecer', CARPETA)
    await tocar('seguir')
    await pagina.locator('[data-prueba="a-votar"]').waitFor()
    await pagina.reload()
    await captura(pagina, '5-debate', CARPETA)
    await tocar('a-votar')
    await tocar(lobo)
    await captura(pagina, '6-voto', CARPETA)
    await tocar('echar')
    await esperarTexto('¡Era lobo!')
    await captura(pagina, '7-expulsion', CARPETA)
    await tocar('seguir')
    await esperarTexto('¡Gana el pueblo!')
    await captura(pagina, '8-final', CARPETA)
    await tocar('seguir')
    await pagina.locator('[data-prueba="podio"]').waitFor()
  }),
  prueba('Noche de lobos, en una sala', { sala: true, jugadores: grupo([4, 3, 2, 4, 3]), juego: 'lobos' }, async ({ paginas, tocarEn }) => {
    const toque = (p, cual) => p.locator(`[data-prueba="${cual}"]`).first().tap()
    await tocarEn(0, 'empezar')
    const papeles = []
    for (const p of paginas) papeles.push(await p.locator('[data-prueba="papel"]').getAttribute('data-papel'))
    assert.deepEqual([...papeles].sort(), ['guardia', 'lobo', 'pueblo', 'pueblo', 'vidente'])
    const dentro = new Set(paginas)
    for (let noche = 1; ; noche++) {
      assert.ok(noche < 12, 'no acaba')
      for (const p of dentro) {
        await p.locator('[data-prueba="elegir"]').waitFor()
        // El lobo asusta a la última persona que pueda y la guardia protege a la primera: así no se salva nadie.
        const libres = p.locator('.selector-jugador button:not([disabled])')
        await (papeles[paginas.indexOf(p)] === 'lobo' ? libres.last() : libres.first()).tap()
        await toque(p, 'elegir')
        await toque(p, 'listo')
      }
      await paginas[0].getByText('Sale el sol y…').waitFor()
      if (noche === 2) await captura(paginas[0], '9-sala-amanecer', CARPETA)
      await tocarEn(0, 'seguir')
      await paginas[0].locator('[data-prueba="a-votar"], [data-prueba="papeles"]').first().waitFor()
      if (await paginas[0].locator('[data-prueba="papeles"]').isVisible()) break
      if (noche === 1) await captura(paginas[1], '10-sala-debate', CARPETA)
      await tocarEn(0, 'a-votar')
      for (const p of [...dentro]) {
        await p.locator('[data-prueba="votar-nadie"], [data-prueba="hechos"]').first().waitFor()
        if (await p.locator('[data-prueba="votar-nadie"]').isVisible()) continue
        await captura(p, '11-sala-fuera', CARPETA) // se fue esta noche
        dentro.delete(p)
      }
      // Se vota después de mirar todas las pantallas: con el último voto cambian.
      for (const p of dentro) await toque(p, 'votar-nadie')
      await paginas[0].getByText('Hoy no se va nadie').waitFor()
      await tocarEn(0, 'seguir')
    }
    for (const p of paginas) await p.getByText('¡Ganan los lobos!').waitFor()
    await captura(paginas[2], '12-sala-final', CARPETA)
  }),
])
