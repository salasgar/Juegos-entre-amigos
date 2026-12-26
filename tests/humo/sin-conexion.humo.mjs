// Sin conexión: con el service worker puesto se corta la red, se recarga y se juega. Y una versión nueva sustituye a la
// anterior. Se prueba sobre una copia del sitio, para poder cambiarle cosas sin tocar el de verdad.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { captura, grupo, prueba } from './arnes.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CARPETA = '20-pulido'
const copia = mkdtempSync(join(tmpdir(), 'ja-sin-conexion-'))
process.once('exit', () => rmSync(copia, { recursive: true, force: true }))
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'vendor', 'datos', 'iconos', 'herramientas']) {
  cpSync(join(RAIZ, f), join(copia, f), { recursive: true })
}
const regenerar = () => execFileSync(process.execPath, [join(copia, 'herramientas', 'lista-cache.mjs'), copia])
regenerar()

const instalado = (pagina) => pagina.waitForFunction(async () => {
  await navigator.serviceWorker.ready
  return Boolean(navigator.serviceWorker.controller)
})

await prueba('Sin conexión', { raiz: copia, jugadores: grupo([4, 3]), ruta: '?sw#/' }, async (app) => {
  const { pagina, contexto, tocar, esperarTexto, url } = app
  await instalado(pagina)

  await contexto.setOffline(true)
  await pagina.reload()
  await tocar('un-movil')
  await pagina.goto(`${url}?sw#/juego/cinco-segundos`)
  await tocar('rondas-menos')
  await tocar('empezar')
  for (let turno = 0; turno < 4; turno++) {
    await tocar('comenzar')
    await tocar('parar')
    await tocar('si')
    if (await pagina.locator('[data-prueba="podio"]').count()) break
  }
  await esperarTexto(/¡Gana|¡Empate/)
  await captura(pagina, 'sin-conexion-final', CARPETA)
  // Un juego que no se ha abierto nunca también está guardado.
  await pagina.goto(`${url}?sw#/juego/cifra`)
  await pagina.locator('[data-prueba="empezar"]').waitFor()
  await contexto.setOffline(false)

  // Versión nueva: cambia un fichero, se regenera la lista y al recargar avisa.
  appendFileSync(join(copia, 'css', 'base.css'), '\n:root { --version-de-prueba: nueva; }\n')
  regenerar()
  const version = () => pagina.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--version-de-prueba').trim())
  await pagina.goto(`${url}?sw#/`)
  await pagina.reload()
  await pagina.locator('[data-prueba="version-nueva"]').waitFor()
  assert.equal(await version(), '', 'hasta que se pulsa, sigue la de antes')
  await captura(pagina, 'sin-conexion-version-nueva', CARPETA)
  await Promise.all([pagina.waitForEvent('load'), tocar('actualizar')])
  await pagina.locator('[data-prueba="un-movil"]').waitFor()
  assert.equal(await version(), 'nueva')
  assert.equal((await pagina.evaluate(() => caches.keys())).length, 1, 'la caché vieja se borra')
})
