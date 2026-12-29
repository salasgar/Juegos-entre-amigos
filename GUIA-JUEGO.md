# Cómo se programa un juego

Guía para quien añade un juego a «Juegos entre amigos» sin haber visto antes el código. El ejemplo de referencia es
`js/juegos/cinco-segundos/`: **léelo entero** (son 400 líneas) antes de empezar el tuyo y copia su forma.

1. [Lo esencial](#1-lo-esencial) · 2. [El motor](#2-el-motor) · 3. [La vista](#3-la-vista) ·
4. [Recorrido por Cinco Segundos](#4-recorrido-por-cinco-segundos) · 5. [Adaptar por nivel](#5-adaptar-por-nivel) ·
6. [Componentes](#6-componentes) · 7. [Utilidades](#7-utilidades) · 8. [Estilo](#8-estilo) ·
9. [Pruebas](#9-pruebas) · 10. [Salas](#10-salas) · 11. [Trampas](#11-trampas) ·
12. [Lista de comprobación](#12-lista-de-comprobación-de-juego-terminado)

## 1. Lo esencial

- Web estática **sin compilar**: módulos ES que el navegador carga tal cual. Interfaz con Preact y `htm` (como JSX,
  pero en plantillas de texto). Sin dependencias nuevas.
- Un juego son estos ficheros. Nada más: el juego ya está en `js/juegos/registro.js`, y en cuanto existe su `index.js`
  aparece en el catálogo.

```
js/juegos/<id>/index.js         exporta { motor, Vista, reglas, Opciones?, pantallaCompleta? }
js/juegos/<id>/motor.js         las reglas: lógica pura
js/juegos/<id>/vista.js         lo que se ve y se toca
js/juegos/<id>/estilo.css       si hace falta
js/juegos/<id>/motor.test.js    pruebas del motor (Node)
datos/<id>.js                   el contenido (si tiene) y datos/<id>.test.js
tests/humo/<id>.humo.mjs        una partida entera en un navegador
```

- La **plataforma** pone todo lo demás: cabecera con salir y «?», reglas y opciones antes de empezar, la cortina «Pasa
  el móvil a…», guardar y recuperar la partida, el podio y la clasificación final, y el marcador de la velada.
- Todo en español de España: textos, nombres de variables y comentarios.
- Rutas **siempre relativas** (`../../nucleo/…`): el sitio se publica en una subcarpeta.

```js
// js/juegos/<id>/index.js
import { usarEstilo } from '../../nucleo/estilo.js'
import motor from './motor.js'
import { Opciones, Vista } from './vista.js'

usarEstilo(import.meta.url)          // carga el estilo.css de esta carpeta (quítalo si no lo hay)

const reglas = ['Frase corta.', '…']  // de 4 a 8; las entiende un niño de 10 años

export { motor, Opciones, reglas, Vista }
```

Para verlo: `npm run servir` y abre `http://127.0.0.1:8765/`. Cada componente, funcionando, en
`http://127.0.0.1:8765/tests/humo/muestrario.html#1` (hasta `#6`).

## 2. El motor

Un objeto con funciones puras. **Sin DOM, sin `Math.random`, sin `Date.now`**, y con un estado que se pueda pasar a JSON
(nada de `undefined`, `Map`, `Set`, `Date` ni funciones). Es el mismo para los dos modos.

```js
export default {
  id: 'cinco-segundos',
  opcionesPorDefecto({ jugadores, modo }) { … },   // objeto plano
  crear({ jugadores, opciones, modo }, ctx) { … }, // → estado
  aplicar(estado, accion, ctx) { … },              // → estado NUEVO; no cambia el recibido
  vistaDe(estado, idJugador) { … },                // → lo que ve ese jugador, sin secretos ajenos
  aQuienToca(estado) { … },                        // solo modo mesa: null | { id, privado }
  plazo(estado) { … },                             // null | { fin: ms, accion }
  terminado(estado) { … },                         // → booleano
  puntuaciones(estado) { … },                      // → { [idJugador]: puntos }
  unidad(estado) { … },                            // OPCIONAL: ['título', 'títulos'] en vez de puntos
}
```

**`jugadores`**: `[{ id, nombre, nivel (1-4), color, emoji }]`, en el orden en que están sentados.
**`modo`**: `'mesa'` (un móvil que se pasa) o `'sala'` (cada uno con el suyo). Guárdalo en el estado: el flujo puede cambiar.

**`accion`**: `{ tipo, de, anfitrion, …datos }`. `de` y `anfitrion` los pone la plataforma, no la vista: `de` es el id de
quien la envía, o `null` si viene de la pantalla común o de un plazo; `anfitrion` es `true` si viene de quien dirige la
partida (en mesa, siempre; en sala, el jugador que la ha creado) o de un plazo.
- Una acción que no toca (fase equivocada, jugador equivocado, datos raros) **se ignora: devuelve el mismo `estado`**,
  la misma referencia. Nunca lances una excepción.
- No te fíes de los datos: comprueba tipos y rangos de lo que manda la vista.

**`ctx`**: `{ azar, ahora, elegir }`.
- `azar.entero(n)` (0 a n-1), `azar.elegir(lista)`, `azar.barajar(lista)` (devuelve una copia).
- `ahora`: milisegundos del momento de la acción.
- `elegir(banco, lista)` da un elemento de `lista` evitando los que han salido hace poco **en este móvil**, también en
  otras partidas. Con un tercer argumento, `elegir(banco, lista, n)`, una lista de `n` distintos. `banco` es un nombre
  tuyo: `'patata.2'`. **El contenido se saca siempre con `ctx.elegir`; los sorteos del juego, con `ctx.azar`.**

**`vistaDe(estado, null)`** es la pantalla común: lo que puede ver todo el mundo. Con un id, lo que ve ese jugador. Si
hay algo que no se debe saber (quién es el impostor, cuándo explota la bomba), no puede estar en la vista, aunque la
pantalla no lo pinte. No metas en la vista los datos de los jugadores: la vista del juego ya recibe `jugadores`; usa ids.

**`aQuienToca`** (solo modo mesa) dice quién tiene el móvil:

| Devuelve | Se ve |
|---|---|
| `null` | la pantalla común: `vistaDe(estado, null)`, `yo` es `null` y las acciones llegan con `de: null` |
| `{ id, privado: false }` | la vista de ese jugador, sin cortina; `de: id` |
| `{ id, privado: true }` | la cortina «Pasa el móvil a NOMBRE» y, al tocarla, su vista; `de: id` |

Al quitar la cortina el motor recibe **`{ tipo: 'destapar', de: id }`**. Úsalo para que un tiempo empiece cuando el
jugador ya tiene el móvil, y no antes; si no te hace falta, ignóralo. Dos pantallas privadas seguidas del **mismo**
jugador no llevan cortina en medio. Al recargar la página, la cortina vuelve a salir.

**`plazo`**: si hay una cuenta atrás en marcha, `{ fin, accion }`. La plataforma aplica `accion` (con `de: null`) cuando
llega `fin`, nunca antes. **La vista no decide cuándo se acaba el tiempo**, solo lo pinta. Reglas:
- `fin` es una hora (`ctx.ahora + 5000`), no una duración. Guárdala en el estado al empezar la cuenta.
- La acción del plazo tiene que cambiar el estado; si no, la plataforma lo saca como error por la consola.
- Comprueba `ctx.ahora >= fin` en `aplicar`, para que nadie pueda adelantarla.
- El tiempo no se para mientras se mira la ayuda, ni con la página cerrada.

**`terminado`** en `true` cierra la partida: la plataforma pide `puntuaciones` y pasa **enseguida** al podio, la
clasificación y «Otra partida» (no los hagas tú). Si tu juego tiene un final propio (los diplomas, el último cuento), que
sea una fase más, y `terminado` solo cuando pulsen «Ver la clasificación». Gana quien más puntos tenga; los empates los
resuelve la plataforma. Cada ganador se lleva una copa en la velada.

Un motor de verdad se escribe como una tabla de fases y acciones:

```js
aplicar(estado, accion, ctx) {
  switch (`${estado.fase}/${accion.tipo}`) {
    case 'turno/comenzar': return comenzar(estado, ctx)
    case 'reto/tiempo': return ctx.ahora >= estado.plazo.fin ? aVeredicto(estado) : estado
    default: return estado
  }
}
```

## 3. La vista

```js
export function Vista({ vista, yo, jugadores, enviar, modo, esAnfitrion, reloj, opciones }) { … }
export function Opciones({ opciones, cambiar, jugadores, modo }) { … }   // si el juego tiene ajustes
```

- `vista` = `motor.vistaDe(estado, yo?.id ?? null)`. `yo` es el jugador que mira, o `null` en la pantalla común.
- `enviar({ tipo: 'veredicto', logrado: true })` manda una acción. Sin `de`.
- `reloj()` da la hora alineada con la del motor. **Para las cuentas atrás usa siempre `reloj`, no `Date.now()`.**
- `cambiar({ rondas: 5 })` recibe solo lo que cambia. Las opciones se recuerdan de una partida a otra. Solo existen las
  claves que devuelve `opcionesPorDefecto`: ponlas todas ahí.
- La vista es un reflejo: todo lo que importe para el juego vive en el estado del motor. `useState`, solo para cosas de
  la pantalla (un texto a medio escribir). Si se recarga la página, lo que esté en `useState` se pierde.

Forma de todas las pantallas: un `Cuerpo` (lo de en medio, se desplaza si no cabe) y un `Pie` (los botones, siempre a la
vista). La cabecera ya está puesta.

```js
import { Boton, Cuerpo, html, Pie, TextoGrande, useEffect } from '../../ui/componentes.js'

function Turno({ quien, enviar }) {
  return html`
    <${Cuerpo} centrado key="turno">
      <${TextoGrande}>${quien.nombre}<//>
    <//>
    <${Pie}>
      <${Boton} grande alTocar=${() => enviar({ tipo: 'comenzar' })} prueba="comenzar">Comenzar<//>
    <//>`
}
```

Recordatorio de `htm`: los componentes van como `<${Boton}>…<//>`, los atributos con valor como `max=${10}`, los
eventos como `onClick=${fn}`, y las listas llevan `key=${…}`. Pon una `key` distinta al `Cuerpo` de cada fase para que
empiece arriba y con su animación.

**Sonidos y vibración al cambiar de fase**, en un `useEffect` que dependa de la fase:

```js
useEffect(() => { if (vista.fase === 'explosion') { sonar('explosion'); vibrar([300, 100, 500]) } }, [vista.fase])
```

**Pantalla completa, sin cabecera** (para juegos como el de los dedos o el de la frente): exporta desde `index.js`
`pantallaCompleta: (vista) => booleano`. Mientras sea `true`, solo queda un botón «✕» flotante a media altura en el
borde izquierdo (48 px): no pongas nada importante debajo.

## 4. Recorrido por Cinco Segundos

- **`motor.js`**. Fases `turno → lectura → reto → veredicto → … → fin`. `aplicar` es la tabla de fases y acciones, y
  cada transición es una función corta que devuelve un estado nuevo con `{ ...estado, … }`. `POR_NIVEL` tiene toda la
  adaptación por edad. `vistaDe` arma lo que la pantalla necesita con ids de jugadores. Como todo se juega con el móvil
  en la mesa, `aQuienToca` es siempre `null`.
- **`vista.js`**. `Vista` elige el componente de la fase. Cada uno es un `Cuerpo` y un `Pie`. `Opciones` usa `Contador`,
  `Segmentos` e `Interruptor`.
- **`motor.test.js`**. Partidas enteras con 2, 5 y 10 jugadores, los tiempos por nivel, las acciones fuera de sitio, el
  rebote y los puntos.
- **`tests/humo/cinco-segundos.humo.mjs`**. La partida en el navegador, con el reloj adelantado y capturas.

**Leer en voz alta antes de que corra el tiempo** (nivel 1). El motor no sabe cuándo acaba la voz: hay una fase
`lectura` que termina con la acción `leido`, que manda la vista; y, por si no llega nunca, un `plazo` de seguridad que
hace lo mismo. Cópialo tal cual:

```js
// motor
case 'lectura/leido': return empezarCuentaAtras(estado, ctx)
plazo: ({ fase, plazo }) => fase === 'lectura' ? { fin: plazo.fin, accion: { tipo: 'leido' } } : …

// vista
useLectura(texto, { activa: vista.fase === 'lectura', alAcabar: () => enviar({ tipo: 'leido' }) })
// y un botón «Ya está leído» que manda lo mismo, por si lo lee una persona
```

## 5. Adaptar por nivel

| Nivel | Edad | Qué necesita |
|---|---|---|
| 1 Peques | 4-6 | **No lee con soltura.** Emoji grande, palabras muy cortas, voz, botones enormes y más tiempo |
| 2 Niños | 7-11 | Lee bien frases cortas. Más tiempo que un adulto |
| 3 Jóvenes | 12-17 | Como un adulto, con otras referencias |
| 4 Adultos | 18+ | Más dificultad y sutileza, no otro tono |

- El nivel que cuenta es `jugador.nivel` (se puede cambiar a mano); la edad no llega a los juegos.
- Si cada uno juega lo suyo, usa **el nivel de cada jugador**. Si el contenido es común, el del grupo:
  `nivelDelGrupo(jugadores)` (el menor) o `nivelDelGrupo(jugadores, { desde: 2 })` (sin contar a los peques, en los
  juegos desde 7 años: si aun así juega uno, no baja el nivel de los demás).
- **Edad mínima** (`desde`, en `js/juegos/registro.js`): sin él, el juego es desde 4 años y un peque tiene que poder
  jugar su parte sin leer. `desde: 7` en todos los modos, `desde: { sala: 7 }` solo en sala. El catálogo dice «Desde N
  años» y, antes de empezar, `avisoDeEdad` avisa si hay un peque: que forme equipo con otro jugador (un equipo es un
  solo jugador: una ficha, un turno, unos puntos) o que descanse. **Se avisa, no se impide jugar.** No hay que
  programar equipos.
- **Bancos de contenido**: `export default { 1: [...], 2: [...], 3: [...], 4: [...] }` en `datos/<id>.js`. En el nivel 1,
  con un emoji delante (`'🐦 animales que vuelan'`), que la vista separa con `separarEmoji` para pintarlo en grande.
- **Tono siempre familiar**: nada picante, ni alcohol, ni violencia, ni humor a costa de nadie, ni nada que avergüence a
  un niño delante de su familia. Tampoco preguntas cuya respuesta pueda destripar la magia de la Navidad.

## 6. Componentes

Se importan todos de `../../ui/componentes.js`, junto con `html` y los hooks (`useState`, `useEffect`, `useMemo`,
`useRef`…). Míralos funcionando en el muestrario.

| Componente | Ejemplo |
|---|---|
| `Cuerpo` | `<${Cuerpo} centrado key="fase">…<//>` |
| `Pie` | `<${Pie}>…<//>`; con `fila`, los botones uno al lado del otro |
| `Tarjeta` | `<${Tarjeta} acento="#3DBB5C">…<//>` |
| `TextoGrande` | `<${TextoGrande}>${reto}<//>` — se encoge solo si el texto es largo. Pásale solo texto |
| `Boton` | `<${Boton} tipo="si" grande icono="✔" alTocar=${fn} desactivado=${x} prueba="si">Sí<//>` — tipos: `principal`, `secundario`, `suave`, `si`, `no`. Ignora un segundo toque en 350 ms; con `repetible`, no (para machacar) |
| `BotonVoz` | `<${BotonVoz} texto=${pregunta} />` — 🔊, lo lee al tocarlo |
| `CampoTexto` | `<${CampoTexto} etiqueta="Tu palabra" valor=${t} alCambiar=${setT} alAceptar=${enviarlo} maximo=${40} prueba="palabra" />` — con `varias`, de varias líneas; `modo="numeric"`, teclado de números; `enfocar`, abre el teclado |
| `Contador` | `<${Contador} etiqueta="Rondas" valor=${n} min=${1} max=${10} paso=${1} alCambiar=${fn} prueba="rondas" />` |
| `Interruptor` | `<${Interruptor} etiqueta="Rebote" ayuda="Qué hace" valor=${si} alCambiar=${fn} prueba="rebote" />` |
| `Segmentos` | `<${Segmentos} etiqueta="Mecha" opciones=${[{ valor: 'corta', texto: 'Corta' }, …]} valor=${v} alCambiar=${fn} prueba="mecha" />` — hasta 4 opciones cortas |
| `Avatar` | `<${Avatar} jugador=${j} tamano="l" nombre />` — tamaños `s` `m` `l` `xl` |
| `Ficha`, `FichaNivel` | `<${Ficha} icono="🌿" color="#3DBB5C">Naturaleza<//>`, `<${FichaNivel} nivel=${2} />` |
| `ListaJugadores` | `<${ListaJugadores} jugadores=${jugadores} puntos=${vista.puntos} activo=${id} />` |
| `SelectorJugador` | `<${SelectorJugador} jugadores=${jugadores} elegido=${id} alElegir=${fn} desactivados=${[yo.id]} />` — para votar; vale para quien no lee. `elegido` admite una lista de ids |
| `Cronometro` | `<${Cronometro} fin=${plazo.fin} total=${plazo.total} reloj=${reloj} />` — tamaños `s` `m` `l`; suena en los tres últimos segundos salvo `conSonido=${false}` |
| `Marcador` | `<${Marcador} jugadores=${jugadores} puntuaciones=${puntos} unidad=${['título', 'títulos']} resaltar=${yo?.id} />` |
| `Podio`, `Confeti` | los usa el final de partida; `<${Confeti} />` vale para celebrar algo a mitad |
| `Dialogo` | `<${Dialogo} titulo="…" alCerrar=${fn}>…<//>` — existe mientras se pinta. **Nada de `alert` ni `confirm`** |
| `Confirmar` | `<${Confirmar} titulo="¿Seguro?" texto="…" si="Borrar" no="Volver" alAceptar=${fn} alCerrar=${fn} />` |
| `Aviso` | `<${Aviso} tipo="error">…<//>` — `info`, `exito`, `error` |

En `../../ui/espera.js`, para los juegos con sala: `Espera` y `ListaHechos` (apartado 10).

En `../../ui/aciertos.js`, `QuienAcierta`: la pantalla de mesa en la que, tras contestar todos a la vez con los dedos, se toca a
quienes han acertado (`<${QuienAcierta} jugadores=${otros} alAceptar=${(ids) => …}>lo de encima<//>`).

`Pantalla`, `Cortina` y `Reglas` son de la plataforma: no las uses en un juego.

Hooks propios: `useLectura(texto, { activa, alAcabar })` lee en voz alta (apartado 4); `useRestante(fin, reloj)` da los
milisegundos que faltan, repintando 10 veces por segundo (para dibujar tu propia barra o mecha); `useAlmacen(clave,
lector)` es de la plataforma. `estiloAcento('#5AA9FF')`, en un `style=`, cambia el color de acento de lo que haya dentro;
`clases('a', condicion && 'b')` junta clases.

**`data-prueba`**: todo lo que una prueba tenga que tocar lo lleva. En los componentes es la propiedad `prueba`; en
`SelectorJugador` sale solo (`jugador-<id>`).

## 7. Utilidades

En `js/nucleo/`. Las marcadas con ● son puras y valen también en el motor.

| Módulo | Qué da |
|---|---|
| ● `texto.js` | `normalizar('¡Canción!')` → `'cancion'` (la ñ se conserva) · `iguales(a, b)` sin tildes ni mayúsculas · `empiezaPor('Árbol', 'A')` · `separarEmoji('🐦 pájaro')` → `{ emoji, texto }` · `enumerar(['Ana', 'Inés'])` → `'Ana e Inés'` · `plural(3, 'punto')` → `'3 puntos'`, `plural(2, 'vez', 'veces')` |
| ● `niveles.js` | `nivelDelGrupo(jugadores, { desde: 2 })`, `nombreNivel(2)` → `'Niños'`, `infoNivel(n)` |
| ● `clasificacion.js` | `clasificar(jugadores, puntos)` → `[{ jugador, puntos, puesto }]` con empates |
| ● `preguntas.js` | `pedirPregunta({ nivel, tema?, d?, ctx, evitar?, bancos? })`, `TEMAS`, `infoTema(id)` |
| ● `jugadores.js` | `colorTexto('#FFD23F')` → el color de texto que se lee encima |
| `sonido.js` | `sonar('tic' \| 'toque' \| 'acierto' \| 'fallo' \| 'bocina' \| 'explosion' \| 'fanfarria' \| 'redoble')` |
| `voz.js` | `decir(texto)` → promesa: `true` al acabar, `false` si la cortan · `callar()` |
| `vibracion.js` | `vibrar(80)`, `vibrar([200, 80, 200])` |
| `almacen.js` | `leer(clave, porDefecto)`, `guardar(clave, valor)`. Un juego casi nunca lo necesita |

- **La voz, el sonido y la vibración respetan los ajustes y no fallan nunca**, pero pueden no estar (iPhone no vibra; el
  móvil puede estar en silencio): nunca pueden ser la única señal de algo.
- `decir` siempre acaba: si no hay voz, al cabo del tiempo que costaría leerlo. Se salta los emojis y lee `___` como «algo».

**Preguntas tipo test.** `pedirPregunta` devuelve `{ tema, nivel, d, p, opciones, correcta, e }`: `opciones` ya
barajadas, `correcta` es el índice y `e` la explicación (o `''`). `correcta` y `e` son secretas hasta que se responde: no
las pongas en la vista. `d` es la dificultad dentro del nivel (1-3); si no queda ninguna de esa, da otra. Pasa en `evitar`
los enunciados que ya han salido en la partida. En las pruebas, `bancos` admite un banco falso: `{ mundo: { 1: [...] } }`.

Formato de `datos/preguntas/<tema>.js` (temas: `naturaleza`, `mundo`, `historia`, `ciencia`, `arte`, `ocio`):

```js
export default {
  1: [{ p: '¿Qué animal hace «muuu»?', o: ['🐄 La vaca', '🐑 La oveja', '🐔 La gallina', '🐶 El perro'], d: 1 }],
  4: [{ p: '¿…?', o: ['la correcta, SIEMPRE la primera', 'falsa', 'falsa', 'falsa'], d: 3, e: 'Una línea curiosa.' }],
}
```

En el nivel 1, cada opción empieza por un emoji y tiene como mucho tres palabras. Lo vigila `datos/preguntas/formato.test.js`.

## 8. Estilo

- Usa las variables de `css/base.css`: `--fondo`, `--superficie`, `--superficie-2`, `--texto`, `--texto-suave`, `--borde`,
  `--acento` (el color de tu juego, del registro), `--sobre-acento` (texto encima del acento), `--si`, `--no`, `--aviso`,
  `--radio`, `--hueco`. **Ningún color fijo para fondos ni textos**: hay tema claro y oscuro.
- `--acento` es para superficies y bordes, no para texto sobre el fondo (en claro no se lee).
- Clases con el prefijo de tu juego: `.cs-…`, `.pt-…`. Clases comunes: `suave`, `centro`, `pila` (rejilla con hueco),
  `entra` (animación de entrada).
- Se juega **mirando el móvil de lejos**: letra grande, poca información por pantalla, una sola acción principal abajo.
- Tamaños en `rem` o `clamp()`. Que quepa en 390×844 y también en 320×568. Zonas táctiles de 48 px o más.
- Los jugadores se distinguen por **emoji y nombre**, no solo por color.
- Animaciones cortas; `prefers-reduced-motion` ya las apaga todas.

## 9. Pruebas

`npm test` (segundos) y `node tests/humo/<id>.humo.mjs`. Si no encuentra `node`: `export PATH=/opt/homebrew/bin:$PATH`.
La primera vez, `npm install`.

**Del motor**, con `tests/ayuda/simulador.js`:

```js
import { jugadoresDePrueba, simular } from '../../../tests/ayuda/simulador.js'

const partida = simular(motor, { jugadores: jugadoresDePrueba([4, 1, 2]), opciones: { rondas: 2 }, modo: 'mesa', semilla: 7 })
partida.enviar({ tipo: 'comenzar' }, 'j1')   // true si ha cambiado algo; sin id, de: null
partida.ignora({ tipo: 'votar' }, 'j2')      // falla si cambia algo
partida.vencer()                             // salta a la hora del plazo y aplica su acción
partida.esperar(3000)                        // pasa el tiempo sin más
partida.vista('j2'); partida.vista()         // la de un jugador; la común
partida.estado; partida.ahora; partida.toca; partida.terminada; partida.puntuaciones
```

- `jugadoresDePrueba(5)` da niveles mezclados; con una lista, esos niveles. Ids `j1`, `j2`…
- En modo sala, `partida.enviar(accion, 'j1', { anfitrion: true })`.
- `simular` ya vigila en cada acción que no mutes el estado (está congelado) y que el estado y todas las vistas
  sobrevivan a JSON.
- `ctxDePrueba({ semilla, ahora })` da un `ctx` suelto para probar una función.
- **Secretos**: comprueba que `JSON.stringify(partida.vista(id))` no contiene lo que ese jugador no debe saber.

**Del banco** (`datos/<id>.test.js`): mínimos por nivel, sin repetidos tras `normalizar`, sin textos vacíos, longitudes que
quepan y emoji en el nivel 1. Copia `datos/cinco-segundos.test.js`.

**De humo**, con `tests/humo/arnes.mjs`:

```js
import { captura, grupo, prueba } from './arnes.mjs'

await prueba('Patata caliente', { jugadores: grupo([4, 1, 2]), ruta: '#/juego/patata', reloj: true },
  async ({ pagina, tocar, esperarTexto, adelantar }) => {
    await tocar('empezar')                                 // lo que lleve data-prueba="empezar"
    await esperarTexto('Le toca a')
    await captura(pagina, '1-turno', '04-patata')          // en oscuro y en claro
    await adelantar(20_000)                                // solo con reloj: true
    await esperarTexto(/¡Gana|¡Empate/)
  })
```

- `grupo([4, 1, 2])` crea a Ana, Leo y Maximiliano (nombre largo a propósito) con esos niveles e ids `j1`, `j2`, `j3`.
- `prueba` cierra el navegador y falla si la consola saca un error. `almacen: { ajustes: { voz: false } }` siembra más datos.
- `captura` guarda dos PNG en `reparto/salidas/<carpeta>/` (o en `tests/humo/capturas/` si no existe `reparto/`) y falla
  si algo se sale por los lados. **Ábrelas y míralas.**
- En las pruebas la voz «acaba» a los 150 ms y los toques seguidos cuentan todos. Con `reloj: true`, la hora sigue
  corriendo sola y además se puede adelantar.
- **Sin conexión**: tras cambiar cualquier fichero que se publique (`css/`, `js/`, `datos/`, `vendor/`, `iconos/`,
  `index.html`), `node herramientas/lista-cache.mjs` y comitea `sw.js`. `npm test` falla si se olvida.
- El arnés espera 8 s como mucho a cada cosa. Con el equipo cargado: `HUMO_ESPERA_MS=40000 npm run humo`.
- `tests/humo/todo.humo.mjs` juega **todos** los juegos del registro, en cada modo, con el mínimo y el máximo de jugadores,
  tocando al azar lo que haya en pantalla hasta la clasificación: un juego nuevo entra solo. Si se atasca, mira la fase
  en que se queda (`HUMO_TRAZA=1 node tests/humo/todo.humo.mjs <id>`): suele ser una fase sin botón ni plazo.
- Otra pantalla: `prueba(nombre, { ventana: { width: 320, height: 568 } }, …)`.
- Otros selectores: `tocar('.mi-clase')`, `tocar('[data-nombre="Leo"]')` o `pagina.locator(…).tap()`.

## 10. Salas

En una sala cada jugador tiene su móvil. El motor corre **solo en el del anfitrión** (quien ha creado la sala, que también
juega): recibe las acciones de todos y manda a cada uno su vista. El código, el vestíbulo, las reconexiones, el resultado
y la velada los pone la plataforma. El ejemplo de referencia es `js/juegos/impostor/`: motor y vista, los dos modos.

**El motor es el mismo que en mesa.** Lo que cambia:

- `modo` es `'sala'` en `crear`, `opcionesPorDefecto`, la `Vista` y las `Opciones`. Guárdalo en el estado.
- **Las fases en que cada uno hace lo suyo son simultáneas**: llegan acciones de todos, en cualquier orden. `aQuienToca` no
  se consulta y no hay cortina ni acción `destapar`.
- `accion.de` es siempre quien la ha enviado: fíate de él y no de un id que venga en los datos. Nunca es `null` (salvo en
  los plazos): si una acción la puede mandar «cualquiera desde la pantalla común» en mesa, en sala decide quién.
- **Toda fase que espere a que respondan todos la tiene que poder cerrar el anfitrión** con `{ tipo: 'forzar' }`, porque
  un móvil se queda sin batería. Quien no ha respondido se queda sin respuesta, y el motor tiene que seguir bien. Un
  `plazo` no lo sustituye: hacen falta los dos si hay tiempo.
- **Pasar de pantalla** (siguiente ronda, siguiente pregunta) es cosa del anfitrión: `accion.anfitrion ? … : estado`.
- `yo` nunca es `null` en la vista, y `vistaDe(estado, null)` no se usa en sala.
- Los ids de los jugadores son otros (largos y sin sentido): no los pintes ni supongas su forma.
- Los jugadores de una partida no cambian: quien llega tarde espera, y quien se va conserva su sitio por si vuelve.

```js
// motor: cada uno contesta cuando quiere; al contestar el último, o si lo dice el anfitrión, se sigue
case 'voto/votar': return votar(estado, accion.de, accion.id)
case 'voto/forzar': return accion.anfitrion ? aResultado(estado) : estado
```

**Vistas sin secretos y pequeñas.** La vista viaja por la red a ese móvil, y cualquiera puede abrirla con las herramientas
del navegador: lo que un jugador no debe saber no puede estar en ella. Para enseñar quién falta, manda los ids de quienes
han contestado, nunca lo que han contestado. Se manda entera cada vez que cambia: sin repetir lo que no cambia ni lo que
ya no se usa. De 1 a 5 KB es lo normal; el tope, 200 KB (una vista) y 20 KB (una acción). Las vistas viajan como texto
JSON: los `null`, las listas y los objetos vacíos llegan tal cual.

**La vista en sala.** Recibe además `esAnfitrion`: los botones de seguir y de forzar solo salen si es `true`; a los demás
se les dice a qué se espera. Cuando un jugador ya ha hecho lo suyo:

```js
import { Espera, ListaHechos } from '../../ui/espera.js'

if (modo === 'sala' && vista.listos.includes(yo.id)) return html`
  <${Espera} jugadores=${jugadores} hechos=${vista.listos} esAnfitrion=${esAnfitrion}
    alForzar=${() => enviar({ tipo: 'forzar' })}>lo que quieras encima de la lista<//>`
```

`Espera` es la pantalla entera (cuántos faltan, la lista con ✓ y, para el anfitrión, «Seguir sin esperar»); admite `titulo` y
`forzar` (el texto del botón). `ListaHechos` es solo la lista. `enviar` no espera respuesta: la pantalla cambia cuando
llega la vista nueva, en unas décimas. Si hace falta que un botón no se pulse dos veces, que el motor ignore la segunda.

Dos `useState` que dan guerra en sala: la misma pantalla sigue montada de una ronda a otra (en mesa la cortina la
desmonta). Pon al componente de la fase una `key` con la fase y la ronda, como hace `Vista` en `impostor/vista.js`.

**Recorrido por `impostor/`.**
- `motor.js`: fases `palabra → pistas → voto → resultado`. En mesa, `aQuienToca` da el primero que falta en `palabra` y en
  `voto`, con `privado: true`; en sala esas mismas acciones (`listo`, `votar`) llegan en cualquier orden y **el motor no
  distingue los modos**. `vistaDe` da a cada uno su palabra, y la vista del impostor tiene la misma forma que las demás.
- `vista.js`: un componente por fase para los dos modos; `modo` y `esAnfitrion` solo cambian textos y botones.
- `motor.test.js`: `sinSecretos` recorre la vista de cada jugador antes de cada acción y falla si encuentra lo ajeno. La
  misma partida se juega en los dos modos.

**Pruebas del motor en sala**: `simular(motor, { modo: 'sala', … })`, con `partida.enviar(accion, 'j3')` en un orden que no sea
el de la lista, y `partida.enviar({ tipo: 'forzar' }, 'j1', { anfitrion: true })` con respuestas sin dar. Comprueba también que
`forzar` de quien no es el anfitrión se ignora.

**Prueba de humo en sala**: `prueba` con `sala: true` abre una pestaña por jugador, crea la sala y mete a todos. El primero es
el anfitrión, y los ids son `j1`, `j2`…

```js
await prueba('Mi juego en una sala', { sala: true, jugadores: grupo([4, 1, 2]), juego: 'mi-juego' },
  async ({ pagina, paginas, tocarEn, de, enTodas }) => {
    await tocarEn(0, 'rondas-menos')                        // 0, 'Ana' o 'j1': la anfitriona, que es también `pagina`
    await tocarEn(0, 'empezar')
    await enTodas(async (p, jugador) => {                   // en cada pestaña, de una en una
      await p.locator('[data-prueba="listo"]').tap()
    })
    await tocarEn('Leo', 'jugador-j1')
    await captura(de('Leo'), 'voto', 'NN-mi-juego')
    await de('Leo').reload()                                // sigue en su sitio
    for (const p of paginas) await p.locator('[data-prueba="podio"]').waitFor()
  })
```

Con `reloj: true`, `adelantar` mueve el reloj de todas las pestañas a la vez. Para verlo a mano: `npm run servir`, abre
`http://127.0.0.1:8765/` en varias pestañas, crea una sala en una y entra con el código en las demás. **Cada pestaña es un
jugador** y recargarla no lo cambia; comparten el perfil recordado, así que hay que escribir el nombre en cada una. Con
`?local` en la dirección las salas van siempre entre pestañas, aunque haya Firebase configurado (así van las pruebas).

**Por dentro**, por si hay que buscar un fallo: `js/red/transporte.js` (la interfaz y lo que cumple cualquier transporte),
`transporte-local.js`, `transporte-firebase.js`, `sala.js` (los datos de una sala y su código), `anfitrion.js` (corre el motor)
y `cliente.js` (lo que ve un móvil). Las pantallas, en `js/pantallas/sala*.js`. Ningún juego los toca.

## 11. Trampas

- `motor.js` y `datos/*.js` se cargan en Node: no pueden importar nada que toque `window` o `document`, tampoco
  `ui/componentes.js` ni `sonido.js`.
- `sort`, `push`, `splice` y `reverse` cambian la lista: en el motor, sobre una copia (`[...lista]`).
- Las claves de un objeto son textos: `banco[1]` funciona, pero `Object.keys(banco)` da `'1'`.
- En una vista privada, al enviar la acción que acaba el turno, el componente desaparece: no hagas nada después.
- Una acción que se envía después de una espera (voz, animación) puede llegar cuando la fase ya ha cambiado: el motor
  la ignora si no toca, así que no pasa nada. No lo «arregles» en la vista.
- En iPhone: un campo con letra menor de 16 px hace zoom (usa `CampoTexto`); los sensores piden permiso dentro de un
  toque; no hay vibración; el teclado tapa media pantalla (un campo, arriba; el botón, en el `Pie`).
- Un juego con un error de sintaxis sale como «Próximamente» en el catálogo: mira la consola del navegador.
- `python3 -m http.server` mezcla ficheros viejos y nuevos por la caché: usa `npm run servir`.

## 12. Lista de comprobación de «juego terminado»

- [ ] Las reglas de la ficha del juego están todas, sin añadidos.
- [ ] `reglas`: de 4 a 8 frases cortas que entiende un niño de 10 años, y dicen qué hacer con los peques.
- [ ] Si tiene sala: una partida entera en `simular` y otra en el navegador con `sala: true`; `forzar` cierra cada fase que
  espera a todos, y solo lo puede hacer el anfitrión.
- [ ] Funciona con el mínimo y el máximo de jugadores del registro, con niveles mezclados y con un nivel 1.
- [ ] Un peque puede jugar su parte sin leer (o el juego lleva `desde: 7` en el registro y las reglas lo dicen).
- [ ] Ninguna fase se puede quedar atascada: siempre hay un botón o un plazo que la cierra.
- [ ] Las vistas no llevan secretos (hay una prueba que lo comprueba).
- [ ] Recargar la página en cada fase deja la partida donde estaba.
- [ ] Con el sonido, la voz y la vibración apagados se entiende todo.
- [ ] Textos revisados: tildes, ¿? y ¡!, comillas «», sin suponer si alguien es chico o chica.
- [ ] `npm test`, `node tests/humo/<id>.humo.mjs` y `node tests/humo/plataforma.humo.mjs`, en verde.
- [ ] Capturas de todas las pantallas, en oscuro y en claro, **miradas**: nada cortado, tapado ni ilegible, tampoco con
  «Maximiliano» ni con el máximo de jugadores.
- [ ] Ningún fichero común tocado y ningún dato personal en el código, los datos ni los commits.
