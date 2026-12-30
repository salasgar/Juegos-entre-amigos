# Las salas y Firebase

Las salas con código necesitan un sitio por el que pasen los mensajes entre los móviles: una base de datos Realtime
Database de Firebase, en el plan gratuito. Aquí está cómo se monta (apartados 1 a 8, unos 20 minutos), cómo se comprueba
que funciona (9), qué protege cada regla (10) y qué límites tiene (11).

Sin montarlo, la aplicación funciona igual en modo «un solo móvil», y las salas salen como «Muy pronto».

> **Ya está montado** (30-12-2026): proyecto `juegos-entre-amigos`, en el plan Spark. Esta página sirve para rehacerlo o
> cambiar algo. Los nombres de los apartados 1 a 6 son los que se vieron ese día en la consola, que sale en español de
> Latinoamérica, también los del 7. Google los cambia de sitio a menudo: si uno no está, usa el buscador de la consola.

## 1. Crear el proyecto

1. Entra en <https://console.firebase.google.com> con tu cuenta de Google → **Para comenzar, configura un proyecto de
   Firebase** (si ya tienes alguno, **Crear un proyecto**, Create a project).
2. Nombre: por ejemplo, `juegos-entre-amigos`. El identificador que sale debajo se verá en la configuración pública: que no
   lleve datos personales. Marca **Acepto las condiciones de Firebase** y desactiva «Únete al Programa para desarrolladores».
3. En las dos pantallas siguientes, desactiva **Gemini en Firebase** y **Google Analytics** (vienen activados) → **Crear
   proyecto**.
4. El plan tiene que ser **Spark** (sin coste). No hace falta tarjeta.

## 2. Activar el acceso anónimo

Nadie se registra: cada navegador recibe solo un identificador anónimo, que se queda guardado en él.

1. Menú → **Seguridad** (Security) → **Authentication** → **Comenzar** (Get started).
2. Pestaña **Método de acceso** (Sign-in method) → **Anónimo** (Anonymous) → **Habilitar** (Enable) → **Guardar** (Save).
   La «limpieza automática» (borra las cuentas anónimas de más de 30 días) se dejó sin marcar.
3. No actives ningún otro.

## 3. Autorizar el dominio

En Authentication → **Configuración** (Settings) → **Dominios autorizados** (Authorized domains) → **Agregar un dominio** →
`salasgar.github.io`. (El acceso anónimo funciona aunque falte; así queda bien para lo demás.)

## 4. Crear la base de datos

1. Menú → **Bases de datos y almacenamiento** (Databases & Storage) → **Realtime Database** (no «Firestore», que es otra
   cosa) → **Crear una base de datos** (Create database).
2. Ubicación: **Bélgica (`europe-west1`)**. No se puede cambiar después.
3. Reglas: **modo bloqueado** (locked mode). Nunca «modo de prueba»: deja que cualquiera lo lea y lo escriba todo.
4. Apunta la dirección que sale encima de los datos: `https://<algo>.europe-west1.firebasedatabase.app`.

## 5. Poner las reglas

1. Realtime Database → pestaña **Reglas** (Rules).
2. Borra lo que hay, pega entero el contenido de `database.rules.json` y pulsa **Publicar** (Publish). Si no se publica,
   todo dará «no ha dado permiso».
3. Cada vez que cambie `database.rules.json` hay que volver a pegarlo: publicar la web no toca las reglas.

## 6. Registrar la aplicación y copiar la configuración

1. **Configuración** (la rueda dentada) → **General** → **Tus apps** (Your apps) → el icono **`</>`** (Web).
2. Un nombre cualquiera. **Sin** Firebase Hosting. → **Registrar app** (Register app).
3. De lo que sale, copia estos cinco datos a `js/red/firebase-config.js`:

```js
export default {
  apiKey: 'AIza…',
  authDomain: '<proyecto>.firebaseapp.com',
  databaseURL: 'https://<algo>.europe-west1.firebasedatabase.app',
  projectId: '<proyecto>',
  appId: '1:…:web:…',
}
```

Si `databaseURL` no sale (pasa cuando la app se registra antes de crear la base de datos), es la dirección del apartado 4.
Tiene que ser exacta: con otra región, no conecta.

Esta configuración **no es secreta**: la descarga cualquiera que abra la web. Lo que protege los datos son las reglas.

## 7. Que la clave solo valga desde nuestra web

No es imprescindible, pero evita que otra página gaste nuestro cupo de accesos.

1. <https://console.cloud.google.com/apis/credentials>, con el proyecto elegido arriba. La primera vez pide aceptar las
   **Condiciones del Servicio de Google Cloud**, que son otras que las de Firebase. La prueba gratuita que ofrece arriba no hace falta.
2. Claves de API (API keys) → **Browser key (auto created by Firebase)**.
3. **Restricciones de aplicaciones** (Application restrictions) → **Sitios web** (Websites) → añade:
   - `https://salasgar.github.io/*`
   - `http://localhost:8765/*` y `http://127.0.0.1:8765/*` (para probar en el ordenador con `npm run servir`). La consola no
     admite `*` como puerto: desde cualquier otro puerto, las salas de verdad no funcionan (las de `?local`, sí)
   - `https://<proyecto>.firebaseapp.com/*`
4. **Restricciones de API** (API restrictions): déjalas como estén. Si las tocas, tienen que quedar **Identity Toolkit API**
   y **Token Service API**.
5. Guardar. Avisa de que puede tardar hasta 5 minutos en notarse. En la lista de claves tiene que poner «URL de referencia HTTP».

Ojo: no pongas `https://salasgar.github.io/Juegos-entre-amigos/*`. Los navegadores solo mandan el dominio, sin el resto de la
dirección, y se bloquearía a todo el mundo.

## 8. Publicar

Comitea `js/red/firebase-config.js` y publica la web (`git push`).

## 9. Prueba de aceptación

**A. En el ordenador.** `npm run servir` y dos o tres pestañas en `http://127.0.0.1:8765/?nuevo#/`: con `?nuevo`, cada
pestaña es otro jugador. (Abre cada una escribiendo la dirección: «Duplicar pestaña» copia también al jugador). Sin `?local`:
eso usa el transporte de mentira. Crear sala, unirse con el código y ver que la lista crece en todas.

**B. Con móviles: El Impostor con dos móviles y un ordenador**, en la web publicada. Un móvil con wifi y otro **con datos**;
si puede ser, un iPhone y un Android.

1. El ordenador crea la sala. Un móvil entra leyendo el QR con la cámara; el otro, escribiendo el código.
2. Los tres salen en la lista de los tres, en menos de un segundo.
3. Partida entera de El Impostor: uno, y solo uno, tiene la palabra distinta.
4. A mitad de partida, un móvil se pone en modo avión: él ve el aviso de «sin conexión» y los demás lo ven desconectado (puede
   tardar hasta un minuto). Al quitarlo, sigue en la partida donde estaba.
5. Un móvil bloquea la pantalla un minuto y vuelve: sigue en la partida.
6. El ordenador, que es el anfitrión, recarga la página a mitad: la partida continúa.
7. El anfitrión cierra la sala: a los demás les dice que se ha cerrado. En la consola (Realtime Database → **Datos**), el
   nodo `salas/<CÓDIGO>` ha desaparecido.

**C. Que nadie pueda leer la palabra de otro.** Con una partida en marcha, en un terminal:

```sh
CLAVE='AIza…'                                                   # apiKey
BD='https://<algo>.europe-west1.firebasedatabase.app'           # databaseURL, sin barra al final
SALA='BCDF'                                                     # el código de la sala
WEB='https://salasgar.github.io/'                               # por la restricción del apartado 7

# Un jugador anónimo nuevo. `localId` es su uid; `idToken`, su credencial (dura una hora).
curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$CLAVE" \
  -H 'Content-Type: application/json' -H "Referer: $WEB" -d '{"returnSecureToken":true}' > /tmp/jugador.json
FICHA=$(python3 -c 'import json; print(json.load(open("/tmp/jugador.json"))["idToken"])')

# Lo que sí puede leer quien tenga el código: la lista de jugadores. Las claves son los uid.
curl -s "$BD/salas/$SALA/jugadores.json?auth=$FICHA"

OTRO='…'                                                        # uno de esos uid
# Las cinco tienen que contestar {"error" : "Permission denied"}
curl -s "$BD/salas/$SALA/vistas/$OTRO.json?auth=$FICHA"         # la palabra de otro
curl -s "$BD/salas/$SALA/vistas.json?auth=$FICHA"               # las de todos
curl -s "$BD/salas/$SALA/anfitrion/estado.json?auth=$FICHA"     # el estado de la partida, con todos los secretos
curl -s "$BD/salas.json?auth=$FICHA"                            # la lista de salas
curl -s "$BD/salas/$SALA/jugadores.json"                        # sin sesión iniciada

rm /tmp/jugador.json
```

Si la primera orden de lectura da `null`, el código está mal; si la de `signUp` da un error, falta el apartado 2 o la clave
está restringida a otro dominio.

### Si algo falla

La pantalla lo dice en español, y el error original de Firebase sale en la consola del navegador (en `cause`).

| Qué dice | Qué mirar |
|---|---|
| «Falta activar el acceso anónimo» | Apartado 2 |
| «La clave no vale para esta página» | Apartado 7 (el dominio) o `apiKey` mal copiada |
| «La sala no ha dado permiso» al crear la sala | Reglas sin pegar o sin **Publicar** (apartado 5) |
| «No se ha podido llegar al servidor de las salas», con internet | `databaseURL` mal copiada o de otra región; el cupo del mes gastado; una red (de un colegio, de un hotel) que bloquea Firebase: prueba con datos móviles |

## 10. Qué protege cada regla

Están en `database.rules.json`, sobre las rutas que explica `js/red/sala.js`. Lo que no se permite expresamente está
prohibido. `tests/red/firebase-falso.test.js` las comprueba.

| Dónde | Regla | Qué evita |
|---|---|---|
| todo | hace falta sesión (`auth != null`) | que se lea o se escriba sin pasar por la aplicación o por un acceso anónimo |
| `salas` | sin `.read` | que alguien saque la lista de salas y se meta en la de otros |
| `salas/$codigo` `.write` | crear, si no hay sala o la que hay tiene más de 12 h; a nombre propio, con la hora de ahora y **sin nada más dentro** | que se robe una sala en marcha o que se herede el contenido de la anterior; y las abandonadas se reciclan solas, porque el plan gratuito no tiene tareas programadas |
| ″ | borrarla entera, solo quien la creó | que un gracioso cierre la partida |
| ″ `.validate` | código de cuatro consonantes de las nuestras, y siempre con `meta` | nodos basura, y restos escritos en una sala ya cerrada |
| `meta`, `jugadores`, `publico` | solo se leen durante las 12 h siguientes a crear la sala; después, únicamente `meta/creada`, para saber que el código se puede volver a usar | que probando códigos salgan los nombres de salas abandonadas, que se quedan guardadas hasta que alguien recicla el código |
| `meta` | la lee quien tenga sesión; la cambia el anfitrión, que no puede dejar de serlo | que alguien se nombre anfitrión |
| `meta/creada` | no puede estar en el futuro (un minuto de margen) | salas que no caducarían nunca |
| `jugadores/$uid` | cada uno el suyo; el anfitrión, todos | que alguien cambie el nombre a otro o lo eche |
| ″ `.validate` | tiene que haber `nombre` y `nivel`; campos y tamaños fijos | que quien ya no está deje un resto al desconectarse; textos enormes; y que se guarde algo de más, como la edad |
| `publico` | lo lee quien tenga sesión; lo escribe el anfitrión | que se falseen los puntos |
| **`vistas/$uid`** | **la lee solo ese jugador**; la escribe el anfitrión | **ver la palabra o las cartas de otro.** Por eso nada por encima de `vistas` tiene `.read`: un permiso arriba no se puede quitar abajo |
| `acciones/$clave` | la crea alguien que esté en la sala, a su propio nombre, y no se puede cambiar | votar o contestar por otro |
| `acciones` | las lee y las borra el anfitrión | ver lo que contestan los demás; borrar la jugada de otro |
| `anfitrion/estado` | solo el anfitrión | es la partida entera, con todos los secretos |
| tamaños | nombre 20 letras, acción 20 000, vista y `publico` 200 000, estado 5 000 000 | llenar la base de datos o gastar el cupo de descarga |

**Lo que no evitan:**

- El anfitrión lleva la partida en su móvil: con las herramientas del navegador podría ver los secretos. Es un juego entre
  amigos; evitarlo exigiría un servidor propio, de pago.
- Con el código de una sala, cualquiera ve los nombres de los jugadores. Los códigos son 130 321 y las salas duran poco, pero
  probándolos todos se podría dar con una. Por eso a la sala solo van el nombre que se ponga cada uno y el nivel, nunca la edad.
- Alguien con malas ideas puede crear salas vacías hasta gastar el cupo. Lo peor que pasa es que las salas dejan de ir una
  temporada; no cuesta dinero, porque el plan no tiene tarjeta.

## 11. Límites del plan gratuito (Spark)

| Límite | Cuánto da de sí |
|---|---|
| 100 conexiones a la vez | Cada pestaña o móvil en una sala es una. Unas doce salas de ocho personas |
| 1 GB guardado | Una sala ocupa unos KB, y se borra al cerrarla |
| 10 GB descargados al mes | A razón de 1 a 5 KB por cambio y jugador, cientos de partidas. «Teléfono loco», con sus dibujos, gasta mucho más |

Si se superan, no se cobra nada: a partir de la conexión 101, los nuevos no consiguen entrar («No se ha podido llegar al
servidor de las salas»), y si se acaba la descarga del mes, las salas pueden dejar de funcionar hasta el mes siguiente. El
modo de un solo móvil sigue igual. El consumo está en Realtime Database → pestaña **Uso** (Usage).

No subas al plan Blaze por esto sin poner antes una alerta de presupuesto: ahí sí se paga lo que se gaste.
