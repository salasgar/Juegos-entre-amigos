// La lista de lo que se guarda para jugar sin conexión (en sw.js) tiene que estar al día.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { listaDeCache } from '../../herramientas/lista-cache.mjs'

test('sw.js está al día (si falla: node herramientas/lista-cache.mjs, y comitea sw.js)', () => {
  const { actual, texto } = listaDeCache()
  assert.ok(actual === texto, 'Han cambiado ficheros publicados y sw.js no lo sabe: ejecuta `node herramientas/lista-cache.mjs`')
})

test('en la lista está lo que hace falta y nada de pruebas', () => {
  const { ficheros } = listaDeCache()
  for (const f of ['index.html', 'js/app.js', 'css/base.css', 'vendor/preact-htm.js', 'datos/cinco-segundos.js', 'datos/preguntas/mundo.js', 'iconos/icono-192.png']) {
    assert.ok(ficheros.includes(f), f)
  }
  assert.ok(!ficheros.some((f) => f.endsWith('.test.js') || f.startsWith('tests/')))
  for (const f of ficheros) assert.ok(existsSync(new URL(`../../${f}`, import.meta.url)), f)
})
