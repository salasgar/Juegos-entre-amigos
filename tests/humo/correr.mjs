// Ejecuta todas las pruebas de humo, una detrás de otra, y resume. `npm run humo -- patata` solo las que contengan eso.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const filtro = process.argv[2] ?? ''
const ficheros = readdirSync(aqui).filter((f) => f.endsWith('.humo.mjs') && f.includes(filtro)).sort()
const fallos = ficheros.filter((f) => spawnSync(process.execPath, [join(aqui, f)], { stdio: 'inherit' }).status !== 0)

console.log(`\n${ficheros.length - fallos.length} de ${ficheros.length} ficheros de humo en verde.`)
if (fallos.length) console.log(`Fallan: ${fallos.join(', ')}`)
process.exit(fallos.length || !ficheros.length ? 1 : 0)
