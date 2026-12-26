// Para jugar sin cobertura: guarda la aplicación entera y la sirve desde ahí. Una versión nueva se descarga por detrás
// y espera a que se pulse «Actualizar» (o a que se cierren todas las pestañas). Lo de otros dominios (Firebase) ni se
// toca ni se guarda. La lista la escribe `node herramientas/lista-cache.mjs`: no se cambia a mano.
// ── lista ──
const VERSION = '2b559acb8cbd'
const FICHEROS = [
  'css/base.css',
  'datos/basta.js',
  'datos/cinco-segundos.js',
  'datos/cuento.js',
  'datos/farol.js',
  'datos/frente.js',
  'datos/impostor.js',
  'datos/patata.js',
  'datos/preguntas/arte.js',
  'datos/preguntas/ciencia.js',
  'datos/preguntas/historia.js',
  'datos/preguntas/mundo.js',
  'datos/preguntas/naturaleza.js',
  'datos/preguntas/ocio.js',
  'datos/quien.js',
  'datos/telefono.js',
  'iconos/apple-touch-icon.png',
  'iconos/favicon-32.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'iconos/icono-maskable-512.png',
  'iconos/icono.svg',
  'index.html',
  'js/app.js',
  'js/juegos/basta/estilo.css',
  'js/juegos/basta/index.js',
  'js/juegos/basta/motor.js',
  'js/juegos/basta/vista.js',
  'js/juegos/cifra/estilo.css',
  'js/juegos/cifra/index.js',
  'js/juegos/cifra/motor.js',
  'js/juegos/cifra/vista.js',
  'js/juegos/cinco-segundos/estilo.css',
  'js/juegos/cinco-segundos/index.js',
  'js/juegos/cinco-segundos/motor.js',
  'js/juegos/cinco-segundos/vista.js',
  'js/juegos/cuento/estilo.css',
  'js/juegos/cuento/index.js',
  'js/juegos/cuento/motor.js',
  'js/juegos/cuento/vista.js',
  'js/juegos/cumbre/estilo.css',
  'js/juegos/cumbre/index.js',
  'js/juegos/cumbre/motor.js',
  'js/juegos/cumbre/vista.js',
  'js/juegos/dedos/estilo.css',
  'js/juegos/dedos/index.js',
  'js/juegos/dedos/motor.js',
  'js/juegos/dedos/vista.js',
  'js/juegos/farol/estilo.css',
  'js/juegos/farol/index.js',
  'js/juegos/farol/motor.js',
  'js/juegos/farol/vista.js',
  'js/juegos/frente/estilo.css',
  'js/juegos/frente/inclinacion.js',
  'js/juegos/frente/index.js',
  'js/juegos/frente/motor.js',
  'js/juegos/frente/vista.js',
  'js/juegos/impostor/estilo.css',
  'js/juegos/impostor/index.js',
  'js/juegos/impostor/motor.js',
  'js/juegos/impostor/vista.js',
  'js/juegos/patata/estilo.css',
  'js/juegos/patata/index.js',
  'js/juegos/patata/motor.js',
  'js/juegos/patata/vista.js',
  'js/juegos/quien/estilo.css',
  'js/juegos/quien/index.js',
  'js/juegos/quien/motor.js',
  'js/juegos/quien/vista.js',
  'js/juegos/registro.js',
  'js/juegos/sabelotodo/estilo.css',
  'js/juegos/sabelotodo/index.js',
  'js/juegos/sabelotodo/motor.js',
  'js/juegos/sabelotodo/vista.js',
  'js/juegos/telefono/estilo.css',
  'js/juegos/telefono/index.js',
  'js/juegos/telefono/lienzo.js',
  'js/juegos/telefono/motor.js',
  'js/juegos/telefono/trazos.js',
  'js/juegos/telefono/vista.js',
  'js/mesa.js',
  'js/nucleo/ajustes.js',
  'js/nucleo/almacen.js',
  'js/nucleo/azar.js',
  'js/nucleo/clasificacion.js',
  'js/nucleo/contexto.js',
  'js/nucleo/estilo.js',
  'js/nucleo/jugadores.js',
  'js/nucleo/memoria.js',
  'js/nucleo/niveles.js',
  'js/nucleo/pantalla.js',
  'js/nucleo/preguntas.js',
  'js/nucleo/sonido.js',
  'js/nucleo/temporizador.js',
  'js/nucleo/texto.js',
  'js/nucleo/vibracion.js',
  'js/nucleo/voz.js',
  'js/pantallas/ajustes.js',
  'js/pantallas/catalogo.js',
  'js/pantallas/inicio.js',
  'js/pantallas/juego.js',
  'js/pantallas/jugadores.js',
  'js/pantallas/partida.js',
  'js/pantallas/resultado.js',
  'js/pantallas/rutas.js',
  'js/pantallas/sala-entrada.js',
  'js/pantallas/sala-partida.js',
  'js/pantallas/sala-vestibulo.js',
  'js/pantallas/sala.css',
  'js/pantallas/sala.js',
  'js/pantallas/velada.js',
  'js/pantallas/version.js',
  'js/red/anfitrion.js',
  'js/red/arbol.js',
  'js/red/cliente.js',
  'js/red/firebase-config.js',
  'js/red/sala.js',
  'js/red/transporte-firebase.js',
  'js/red/transporte-local.js',
  'js/red/transporte.js',
  'js/ui/componentes.js',
  'js/ui/espera.js',
  'manifest.webmanifest',
  'vendor/preact-htm.js',
  'vendor/qr.js',
]
// ── fin de la lista ──

const CACHE = `ja-${VERSION}`
const BASE = new URL('./', self.location).href
const PORTADA = new URL('index.html', BASE).href

self.addEventListener('install', (evento) => {
  // `reload`: que no se cuele nada viejo de la caché del navegador.
  evento.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(FICHEROS.map((f) => new Request(new URL(f, BASE), { cache: 'reload' })))))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((c) => c.startsWith('ja-') && c !== CACHE).map((c) => caches.delete(c))))
    .then(() => self.clients.claim()))
})

self.addEventListener('message', (evento) => {
  if (evento.data === 'actualizar') self.skipWaiting()
})

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(BASE)) return
  url.search = ''
  url.hash = ''
  const clave = url.href === BASE ? PORTADA : url.href
  evento.respondWith(caches.open(CACHE).then((cache) => cache.match(clave)).then((guardado) => guardado ?? fetch(request)))
})
