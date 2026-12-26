// Escribe en sw.js la lista de lo que se guarda para jugar sin conexión y su versión, calculada del contenido.
// Hay que ejecutarla cada vez que cambie algo de lo que se publica:   node herramientas/lista-cache.mjs
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SUELTOS = ['index.html', 'manifest.webmanifest']
const CARPETAS = ['css', 'js', 'vendor', 'datos', 'iconos']
const FUERA = /(\.test\.js|\.md|(^|\/)\.[^/]*|(^|\/)compartir\.png)$/ // la imagen de compartir solo la piden otros
const MARCAS = /\/\/ ── lista ──\n[\s\S]*?\/\/ ── fin de la lista ──\n/

function recorrer(raiz, carpeta) {
  return readdirSync(join(raiz, carpeta), { withFileTypes: true }).flatMap((e) => {
    const ruta = `${carpeta}/${e.name}`
    return e.isDirectory() ? recorrer(raiz, ruta) : [ruta]
  })
}

/** Lo que tiene que decir sw.js hoy: { ficheros, version, texto } (`texto`, el sw.js entero ya actualizado). */
export function listaDeCache(raiz = RAIZ) {
  const ficheros = [...SUELTOS, ...CARPETAS.flatMap((c) => recorrer(raiz, c))].filter((f) => !FUERA.test(f)).sort()
  const actual = readFileSync(join(raiz, 'sw.js'), 'utf8')
  const huella = createHash('sha256')
  huella.update(actual.replace(MARCAS, '')) // un cambio en el propio sw.js también es una versión nueva
  for (const f of ficheros) huella.update(`${f}\0`).update(readFileSync(join(raiz, f))).update('\0')
  const version = huella.digest('hex').slice(0, 12)
  const bloque = `// ── lista ──
const VERSION = '${version}'
const FICHEROS = [
${ficheros.map((f) => `  '${f}',\n`).join('')}]
// ── fin de la lista ──
`
  return { ficheros, version, actual, texto: actual.replace(MARCAS, () => bloque) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const raiz = process.argv[2] ? resolve(process.argv[2]) : RAIZ
  const { ficheros, version, actual, texto } = listaDeCache(raiz)
  if (texto !== actual) writeFileSync(join(raiz, 'sw.js'), texto)
  console.log(`sw.js: ${ficheros.length} ficheros, versión ${version}${texto === actual ? ' (ya estaba al día)' : ''}`)
}
