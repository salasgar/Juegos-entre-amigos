# Juegos entre amigos

Juegos para reuniones de amigos y de familia, **sin más material que los móviles**. Para todas las edades, de 4 años a
adultos, y siempre en tono familiar.

**Jugar:** <https://salasgar.github.io/Juegos-entre-amigos/>

Funciona en el navegador del móvil, se puede instalar en la pantalla de inicio y, una vez cargada, se juega también sin
conexión (salvo las salas).

## Los 23 juegos

| Juego | De qué va |
|---|---|
| ⏱️ Cinco Segundos | Tres respuestas antes de que se acabe el tiempo |
| 🕵️ El Impostor | Todos tienen la misma palabra… menos uno |
| 💣 Patata caliente | Di algo y pásala antes de que explote |
| 🙃 En la frente | Adivina la palabra que llevas en la frente |
| 👆 Dedos rápidos | Reflejos: el móvil en la mesa y todos a la vez |
| 🏔️ La Cumbre | Sube la montaña pregunta a pregunta |
| 🧠 Sabelotodo | Preguntas a la vez: cada uno, las de su nivel |
| ✋ ¡Basta! | Una letra, varias categorías y a correr |
| 🎨 Teléfono loco | Dibuja, describe, dibuja… y a ver qué llega |
| 📖 Cuento disparatado | Poned palabras a ciegas y escuchad el cuento |
| 👉 ¿Quién de nosotros…? | Votad quién es más probable que… |
| 🎭 El Farol | Invéntate la respuesta y engaña a los demás |
| 🔢 La Cifra | Llega al número con las fichas que te tocan |
| 📡 En la misma onda | Una pista, una escala y a acertar el punto exacto |
| 🔎 Pista única | Escribe una pista que no se le ocurra a nadie más |
| 🤥 Dos verdades y una trola | Cuenta tres cosas de ti: una es mentira |
| 🐺 Noche de lobos | Hay lobos disfrazados en el pueblo: descubridlos |
| 👁️ A ojo | ¿Cuántos hay? Gana quien más se acerque |
| 🤔 ¿Qué prefieres? | Adivina qué va a elegir cada uno |
| 😜 Dilo con emojis | Cuenta un título sin escribir ni una letra |
| 🃏 Parejas | Levanta dos cartas iguales: a ver esa memoria |
| 🏃 ¡A buscar! | La aplicación pide algo y todos a buscarlo |
| 🟩 Cajitas | Pon rayas, cierra cuadros y no los regales |

## Dos formas de jugar

- **Un solo móvil:** se pasa de mano en mano; una cortina («Pasa el móvil a…») protege lo que es privado.
- **Sala con código:** cada jugador con su móvil. Se crea una sala, los demás entran con el código o el QR. Las salas
  usan Firebase y se activan cuando el proyecto está configurado (`FIREBASE.md`).

## Edades y niveles

Cada jugador tiene un nivel: **1 Peques (4-6 años), 2 Niños (7-11), 3 Jóvenes (12-17), 4 Adultos (18+)**. La edad da el
nivel por defecto y se puede subir o bajar a mano. La edad no sale del móvil: a la sala solo viaja el nivel. En los
juegos con preguntas, cada uno recibe las de su nivel. Los peques tienen juegos que no exigen leer.

Cada juego dice desde qué edad es (4 o 7 años). Los de 7 son El Impostor, El Farol, Teléfono loco, Pista única,
Dos verdades y una trola, Noche de lobos, Dilo con emojis y ¡Basta! en sala:
quien tenga menos forma equipo con otro jugador (cuentan como uno solo) o descansa. La aplicación avisa, no lo impide.

## Probarlo en local

```
npm run servir      # http://localhost:8765
npm test            # pruebas de lógica
npm install && npm run humo   # pruebas de humo en navegador (Chrome)
```

No hay compilación: son módulos ES servidos tal cual. No uses `python3 -m http.server`, porque Chrome mezcla módulos
viejos de su caché; `npm run servir` sirve sin caché.

## Añadir un juego

Cada juego es un motor de lógica pura (`js/juegos/<id>/`) más una vista, con su contenido en `datos/`. El contrato y los
pasos están en [`GUIA-JUEGO.md`](GUIA-JUEGO.md).

## Bibliotecas de otros

Copiadas en `vendor/` (detalle y textos de licencia en [`vendor/LICENCIAS.md`](vendor/LICENCIAS.md)):

- Preact (MIT) y htm (Apache-2.0)
- lean-qr (MIT), generador de códigos QR
- SDK de Firebase, cargado de su CDN solo al entrar en una sala
