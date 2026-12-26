// El muestrario de componentes se pinta sin errores y sin que nada se salga de la pantalla.
import { captura, prueba } from './arnes.mjs'

await prueba('Componentes: muestrario', {}, async ({ pagina, url }) => {
  await pagina.goto(`${url}tests/humo/muestrario.html#1`)
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await pagina.evaluate((x) => { location.hash = x }, n)
    await pagina.waitForTimeout(150)
    await captura(pagina, `muestrario-${n}`, '01-nucleo')
  }
})
