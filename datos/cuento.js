// Contenido de «Cuento disparatado».
//
// tipos: lo que se puede pedir. `forma` es la forma gramatical (igual en todos los niveles), `pide[nivel]` la petición,
// `ej` la palabra que pone la aplicación si nadie la da, `min` el nivel mínimo al que se pide y `propio` si es un
// nombre propio (no se le quita la mayúscula).
// cuentos: `{1:animal}` es un hueco nuevo y `{1}` repite la palabra. Delante de un hueco no va nada que tenga que
// concordar con la respuesta.

export const tipos = {
  animal: {
    emoji: '🐾', forma: 'un animal, con «un» o «una»', ej: 'una jirafa', min: 1,
    pide: { 1: 'Di un animal', 2: 'Un animal que dé un poco de miedo', 3: 'Un animal en peligro de extinción', 4: 'Un animal que no te gustaría encontrarte en la ducha' },
  },
  comida: {
    emoji: '🍽️', forma: 'una comida, sin artículo', ej: 'croquetas', min: 1,
    pide: { 1: 'Di una comida rica', 2: 'Una comida que huela mucho', 3: 'Una comida que pondrías en una pizza y no deberías', 4: 'Un plato que solo sabe hacer bien tu familia' },
  },
  lugar: {
    emoji: '📍', forma: 'un sitio, con «el» o «la»', ej: 'la cocina', min: 1,
    pide: { 1: 'Di un sitio', 2: 'Un sitio donde te lo pasas bien', 3: 'Un sitio donde nunca querrías quedarte sin batería', 4: 'Un sitio donde jamás se debería montar una fiesta' },
  },
  persona: {
    emoji: '🙋', forma: 'el nombre de alguien', ej: 'Ramón', min: 1, propio: true,
    pide: { 1: 'Di el nombre de alguien de aquí', 2: 'El nombre de alguien famoso o de alguien de aquí', 3: 'Alguien famoso que todos conozcan', 4: 'Alguien famoso que te imaginas haciendo la compra' },
  },
  objeto: {
    emoji: '🧸', forma: 'una cosa, con «un» o «una»', ej: 'una cuchara', min: 1,
    pide: { 1: 'Di una cosa de tu casa', 2: 'Una cosa que se guarda en la mochila', 3: 'Una cosa que todo el mundo pierde', 4: 'Una cosa que hay en un cajón y nadie sabe para qué sirve' },
  },
  cuerpo: {
    emoji: '👃', forma: 'una parte del cuerpo, con «el» o «la»', ej: 'la nariz', min: 1,
    pide: { 1: 'Di una parte del cuerpo', 2: 'Una parte del cuerpo que tenga cosquillas', 3: 'Una parte del cuerpo que casi nadie se mira, como «el codo»', 4: 'Una parte del cuerpo que solo recuerdas cuando duele' },
  },
  color: {
    emoji: '🎨', forma: 'un color', ej: 'verde', min: 1,
    pide: { 1: 'Di un color', 2: 'Un color muy chillón', 3: 'Un color que casi nadie sabe distinguir', 4: 'Un color con nombre de catálogo de pinturas' },
  },
  numero: {
    emoji: '🔢', forma: 'un número', ej: '37', min: 1,
    pide: { 1: 'Di un número', 2: 'Un número muy grande', 3: 'Un número con decimales o muy raro', 4: 'Un número que te traiga recuerdos' },
  },
  grito: {
    emoji: '📣', forma: 'una exclamación, sin signos', ej: 'caramba', min: 1,
    pide: { 1: 'Di un grito de alegría', 2: 'Un grito de guerra', 3: 'Lo que gritarías al ver una araña', 4: 'Una exclamación de las de tus abuelos' },
  },
  verbo: {
    emoji: '🏃', forma: 'un verbo en infinitivo, como «saltar»', ej: 'bailar', min: 1,
    pide: { 1: 'Di algo que te gusta hacer: saltar, pintar…', 2: 'Algo que se hace en el recreo, como «correr»', 3: 'Algo que no se debe hacer en una biblioteca', 4: 'Algo que siempre dejas para mañana' },
  },
  profesion: {
    emoji: '🧑‍🚒', forma: 'un oficio, sin artículo', ej: 'bombero', min: 1,
    pide: { 1: 'Di un oficio', 2: 'Un trabajo muy divertido', 3: 'Un trabajo que no existía hace cien años', 4: 'Un trabajo que no querrías hacer ni un lunes' },
  },
  adjetivo: {
    emoji: '✨', forma: 'cómo es algo, como «enorme» o «genial»', ej: 'genial', min: 2,
    pide: { 2: 'Cómo es algo: «enorme», «genial»…', 3: 'Una palabra para algo increíble, como «brutal»', 4: 'Una palabra elegante para describir algo, como «memorable»' },
  },
  adverbio: {
    emoji: '🎭', forma: 'una palabra acabada en «-mente»', ej: 'tranquilamente', min: 3,
    pide: { 3: 'Una palabra acabada en «-mente»', 4: 'Una palabra en «-mente» que suene a informe oficial' },
  },
  ruido: {
    emoji: '💥', forma: 'un ruido, como «pum»', ej: 'pum', min: 1,
    pide: { 1: 'Haz un ruido y escríbelo', 2: 'El ruido de algo que se rompe', 3: 'El ruido de un móvil muy antiguo', 4: 'El ruido que hace la lavadora cuando protesta' },
  },
  ropa: {
    emoji: '🧦', forma: 'una prenda, con «un» o «una»', ej: 'un calcetín', min: 1,
    pide: { 1: 'Di algo que te pones', 2: 'Una prenda muy divertida', 3: 'Una prenda que jamás te pondrías', 4: 'Una prenda que sobrevive en el armario desde hace años' },
  },
  transporte: {
    emoji: '🚲', forma: 'un vehículo, sin artículo', ej: 'patinete', min: 1,
    pide: { 1: 'Di algo para viajar', 2: 'Un vehículo muy lento o muy rápido', 3: 'Un medio de transporte poco corriente', 4: 'En qué irías a una boda para llamar la atención' },
  },
  deporte: {
    emoji: '🏅', forma: 'un deporte o un juego, sin artículo', ej: 'parchís', min: 1,
    pide: { 1: 'Di un juego o un deporte', 2: 'Un deporte difícil', 3: 'Un deporte que casi nadie practica', 4: 'Un deporte que solo ves cada cuatro años' },
  },
  cara: {
    emoji: '😮', forma: 'una sensación, como «susto»', ej: 'susto', min: 1,
    pide: { 1: 'Di cómo te sientes a veces: «sueño», «risa»…', 2: 'Algo de lo que se pone cara: «sueño», «asco»…', 3: 'Lo que sientes un domingo por la tarde, como «pereza»', 4: 'Lo que sientes al abrir una carta del banco, como «intriga»' },
  },
  cancion: {
    emoji: '🎵', forma: 'el título de una canción', ej: 'Cumpleaños feliz', min: 1, propio: true,
    pide: { 1: 'Di una canción', 2: 'Una canción que se pega', 3: 'Una canción que suena en todas las fiestas', 4: 'Una canción que cantas en el coche sin público' },
  },
  cosas: {
    emoji: '📦', forma: 'cosas en plural, sin artículo', ej: 'calcetines', min: 1,
    pide: { 1: 'Di muchas cosas iguales: «globos», «piedras»…', 2: 'Cosas que se coleccionan', 3: 'Cosas que se acumulan sin querer', 4: 'Cosas que nadie tira «por si acaso»' },
  },
}

export const cuentos = [
  {
    titulo: 'El viaje imposible', clase: 'Cuento',
    texto: 'Érase una vez {1:animal} que vivía en {2:lugar} y soñaba con ver mundo. Una mañana cogió {3:objeto}, se puso {4:ropa} y salió en {5:transporte} sin avisar a nadie. Por el camino se encontró con {6:persona}, que se puso a {7:verbo} sin dar explicaciones. «¡{8:grito}!», fue su respuesta, y siguió adelante. Al atardecer llegó a un castillo de color {9:color} donde solo se comía {10:comida}. Allí conoció a alguien que trabajaba de {11:profesion} y que le enseñó la gran regla de los viajeros: antes de dormir, hay que hacer «¡{12:ruido}!» tres veces. Desde entonces vuelve cada verano y nadie sabe por qué. Si alguna vez veis pasar algo muy rápido por vuestra calle, saludad, por si acaso.',
  },
  {
    titulo: 'El dragón de la cocina', clase: 'Cuento',
    texto: 'Había una vez un reino donde todo olía a {1:comida}. Allí mandaba {2:persona}, que guardaba en {3:lugar} un tesoro: un saco repleto de {4:cosas}. Una noche apareció un dragón con cara de {5:cara} que solo sabía {6:verbo}. «¡{7:grito}!», gritaron los vecinos. Alguien que trabajaba de {8:profesion} salió a defender el reino armado con {9:objeto}. El dragón, al verlo, se tapó {10:cuerpo}, hizo «¡{11:ruido}!» y confesó que solo quería practicar {12:deporte}. Y así fue como el reino ganó un amigo y perdió la siesta, porque desde aquel día no se hace otra cosa. Todavía hoy, si pasáis por allí, os invitan a probar.',
  },
  {
    titulo: 'La princesa del patinete', clase: 'Cuento',
    texto: 'En un país de color {1:color} vivía {2:persona}, que no quería coronas ni bailes: quería ser {3:profesion}. Para conseguirlo, viajó en {4:transporte} hasta {5:lugar}, donde un sabio le pidió tres pruebas. La primera, {6:verbo} sin reírse. La segunda, encontrar {7:objeto} entre un montón de {8:cosas}. La tercera, acariciar {9:animal} en {10:cuerpo}. Todo salió {11:adverbio} bien y el sabio exclamó «¡{12:grito}!». Como premio, le regaló un diploma que todavía enseña los domingos a las visitas. Fin, y quien no lo crea que pregunte en el pueblo. Dicen que ahora da clases los martes y que hay lista de espera.',
  },
  {
    titulo: 'Última hora', clase: 'Noticia del telediario',
    texto: 'Buenas noches. Abrimos el informativo con una noticia de {1:lugar}. Testigos aseguran que hoy se ha visto {2:animal} practicando {3:deporte} con {4:ropa}. La policía pide calma y recomienda no {5:verbo} hasta nuevo aviso. {6:persona}, que pasaba por allí, lo ha contado así: «Oí un ruido, algo como “¡{7:ruido}!”, y me quedé con cara de {8:cara}». El ayuntamiento ha repartido montones de {9:cosas} para tranquilizar a la población. Según un estudio, es la vez número {10:numero} que ocurre este año. Seguiremos informando. Y ahora, el tiempo, que hoy viene de color {11:color}.',
  },
  {
    titulo: 'Récord mundial', clase: 'Noticia del telediario',
    texto: 'Noticia de última hora: {1:persona} acaba de batir un récord mundial. Lo ha logrado en {2:lugar}, ante miles de curiosos, al pasar el día entero sin dejar de {3:verbo}, con {4:objeto} en la mano y {5:ropa} como único adorno. Al terminar gritó «¡{6:grito}!» y pidió {7:comida}. El jurado, formado por alguien que trabaja de {8:profesion} y por {9:animal}, ha dado el visto bueno. «Fue un día {10:adjetivo}», declaró el jurado. Ya de vuelta a casa en {11:transporte}, {1} ha anunciado su próximo reto: aprender {12:deporte}. Desde aquí le deseamos toda la suerte del mundo y mucha paciencia a sus vecinos.',
  },
  {
    titulo: 'Tarta sorpresa', clase: 'Receta de cocina',
    texto: 'Hoy cocinamos una tarta que no olvidaréis. Primero, id a {1:lugar} y buscad el paquete que lleve el número {2:numero} en la etiqueta: ese es el bueno. Mezclad {3:comida} con un puñado de {4:cosas} y removed con {5:objeto}. Cuando la masa haga «¡{6:ruido}!», añadid algo de color {7:color} y no paréis de {8:verbo} durante la cocción. Importante: que no se acerque {9:animal}, porque le encanta este plato. Si os mancháis {10:cuerpo}, no pasa nada. Servid con cara de {11:cara} y cantad {12:cancion} mientras los invitados dan el primer bocado. ¡Buen provecho!',
  },
  {
    titulo: 'Sopa de la abuela', clase: 'Receta de cocina',
    texto: 'Receta secreta de la sopa de la abuela, que en su juventud trabajaba de {1:profesion}. Ingredientes: agua, sal, {2:comida} y un pellizco de {3:cosas}. Se calienta en {4:lugar}, siempre con {5:ropa} para que no salpique. Mientras hierve, hay que {6:verbo} alrededor de la olla y decir «¡{7:grito}!» a cada vuelta. Si salta una gota a {8:cuerpo}, se sopla con cariño. La sopa está lista cuando huele a fiesta y {9:animal} llama a la puerta. Se sirve en un plato de color {10:color} y se come {11:adverbio}. Quien repita, friega. Y si alguien pregunta por la receta, se guarda silencio y se cambia de tema.',
  },
  {
    titulo: 'El parte del tiempo', clase: 'El tiempo',
    texto: 'Muy buenas. Mañana amanecerá con nubes de color {1:color} sobre {2:lugar}. A mediodía esperamos una lluvia de {3:cosas}, así que salid con {4:objeto}. En la costa soplará un viento que hará «¡{5:ruido}!» y que obligará a sujetarse {6:cuerpo}. Recomendamos no {7:verbo} al aire libre. Por la tarde el termómetro marcará el número {8:numero} y veréis {9:animal} buscando sombra. Ideal para comer {10:comida}. Por la noche, cielo {11:adjetivo}. Si alguien pregunta, decid que lo ha dicho {12:persona}. Hasta mañana. Recordad que el pronóstico puede fallar, como casi todo lo que anunciamos en este programa.',
  },
  {
    titulo: 'Borrasca en la sierra', clase: 'El tiempo',
    texto: 'Atención, aviso especial: la borrasca bautizada como {1:persona} llega a {2:lugar}. Los expertos, con cara de {3:cara}, anuncian que nevarán {4:cosas} hasta las rodillas. Conviene abrigarse con {5:ropa} y desplazarse solo en {6:transporte}. Un aviso para quienes trabajan de {7:profesion}: hoy toca quedarse en casa y practicar {8:deporte} en el salón. Las autoridades piden vigilar {9:cuerpo} y no olvidar {10:objeto}. Si oís «¡{11:ruido}!», no os asustéis: es solo {12:animal} estornudando. Os mantendremos informados en cuanto podamos salir de casa, que de momento no se ve ni la puerta del garaje. Tened paciencia.',
  },
  {
    titulo: 'El invento del año', clase: 'Anuncio de la tele',
    texto: '¿Cansados de {1:verbo} a mano? ¡Ha llegado el invento del año! Parece {2:objeto}, pero hace mucho más: prepara {3:comida}, ordena {4:cosas} y hasta canta {5:cancion}. Lo usa hasta {6:persona}, que dice: «Desde que lo tengo, ya no me duele {7:cuerpo}». Disponible en color {8:color} y decorado con {9:animal}. Si llamáis ahora al número {10:numero}, os regalamos {11:ropa} totalmente gratis. ¡No esperéis más! Solo en tiendas de {12:lugar}. Oferta válida solo para quien llame antes de que acabe este anuncio. No se admiten devoluciones, ni preguntas difíciles, ni visitas a la fábrica sin cita previa.',
  },
  {
    titulo: 'Vacaciones de ensueño', clase: 'Anuncio de la tele',
    texto: 'Este año regálate un viaje a {1:lugar}. Volarás en {2:transporte} rodeado de {3:cosas} y te recibirá alguien que trabaja de {4:profesion}. Cada mañana podrás {5:verbo} mientras saboreas {6:comida}. Para los más activos, torneos de {7:deporte} junto a {8:animal}. No olvides {9:ropa} ni {10:objeto}. Al volver, tendrás cara de {11:cara} y gritarás de pura alegría. Plazas limitadas. Para reservar, pregunta por {12:persona}. El precio incluye desayuno, sombrilla y un guía que nunca se pierde, o casi nunca. Si algo no te gusta, te devolvemos las gracias por haber venido y una foto de recuerdo para la nevera.',
  },
  {
    titulo: 'Carta al director', clase: 'Carta al colegio',
    texto: 'Estimada dirección del colegio: les escribo para proponer un cambio {1:adjetivo}. Creo que en el recreo deberíamos {2:verbo} y que en el comedor debería haber {3:comida} todos los días. También pido que nos visite {4:animal} una vez por semana y que las clases de {5:deporte} se den en {6:lugar}. El uniforme podría ser {7:ropa} de color {8:color}. Prometo traer {9:objeto} y portarme bien. Si aceptan, les regalaré una colección de {10:cosas}. Reciban un abrazo de parte de {11:persona}. Esperamos su respuesta antes del viernes, porque la clase entera está muy ilusionada.',
  },
  {
    titulo: 'Petición urgente', clase: 'Carta al colegio',
    texto: 'Querido director del colegio: en nombre de toda la clase, necesitamos contarle que hoy ha entrado {1:animal} por la ventana. Se sentó encima de {2:objeto} y se puso a {3:verbo}. La profesora exclamó «¡{4:grito}!» y corrió hasta {5:lugar}. Desde entonces solo comemos {6:comida} y nos duele {7:cuerpo} de tanto reír. Le rogamos que mande a alguien que trabaje de {8:profesion}, con {9:ropa} en la mano, y que venga en {10:transporte}. Firmado: la clase del aula número {11:numero}. Posdata: no es una broma, y tenemos fotos para demostrarlo. Dese prisa, por favor.',
  },
  {
    titulo: 'Perdón por el retraso', clase: 'Excusa por llegar tarde',
    texto: 'Siento muchísimo llegar tarde. Todo empezó cuando me levanté con {1:cuerpo} de color {2:color}. Luego tuve que buscar {3:ropa} por todos los rincones de {4:lugar}. Cuando por fin salí en {5:transporte}, se cruzó {6:animal} que no paraba de {7:verbo}. Tuve que darle {8:comida} para que me dejara pasar. Después, {9:persona} me pidió ayuda para contar {10:cosas}, y eso lleva tiempo. Al llegar, el timbre hizo «¡{11:ruido}!» y comprendí que tenía cara de {12:cara}. No volverá a pasar. Creo. Mañana saldré de casa con una hora de margen, lo prometo de verdad.',
  },
  {
    titulo: 'No ha sido culpa mía', clase: 'Excusa por llegar tarde',
    texto: 'Os juro que salí a tiempo, pero en la puerta me esperaba alguien que trabajaba de {1:profesion} para entregarme {2:objeto}. Para firmar el recibo tuve que {3:verbo} durante un buen rato. Luego el ascensor se paró en el piso número {4:numero} y empezó a sonar {5:cancion}. Al salir pisé {6:comida}, resbalé y me di un golpe en {7:cuerpo}. Grité «¡{8:grito}!» y {9:persona} vino a socorrerme en {10:transporte}. Así que, si me veis con {11:ropa}, no preguntéis. Si hace falta, puedo traer testigos, aunque no garantizo que se acuerden de todo.',
  },
  {
    titulo: 'Vuestro horóscopo', clase: 'Horóscopo',
    texto: 'Las estrellas lo tienen claro para esta semana. El lunes os cruzaréis con {1:animal} cerca de {2:lugar}: es una señal para {3:verbo}. El miércoles alguien os regalará {4:objeto} y sentiréis {5:cara}. En el amor por la buena mesa, todo apunta a {6:comida}. En la salud, cuidado con {7:cuerpo}. Vuestro color de la suerte es el {8:color} y vuestro número, el {9:numero}. El sábado, un encuentro {10:adjetivo} con {11:persona}. Consejo final: decid «¡{12:grito}!» antes de levantaros. Si nada de esto ocurre, es que las estrellas estaban mirando para otro lado. Feliz semana.',
  },
  {
    titulo: 'El signo del calcetín', clase: 'Horóscopo',
    texto: 'Este mes reina el signo del calcetín. Quienes hayan nacido bajo su influencia descubrirán que lo suyo es trabajar de {1:profesion}. Se recomienda vestir {2:ropa}, viajar en {3:transporte} y escuchar {4:cancion} en bucle. Los astros avisan: no juntéis {5:cosas} en {6:lugar}. Si oís «¡{7:ruido}!» por la noche, será la fortuna llamando. Vuestra mascota ideal es {8:animal} y vuestro talismán, {9:objeto}. Practicad {10:deporte} y sonreíd {11:adverbio}. La suerte llegará cuando menos lo esperéis. Compatibilidad total con los signos de la zapatilla y del paraguas perdido. Evitad las discusiones antes de desayunar.',
  },
  {
    titulo: 'La gran final', clase: 'Retransmisión deportiva',
    texto: '¡Bienvenidos a la gran final de {1:deporte}! El estadio, montado en {2:lugar}, está a reventar. Salta al campo {3:persona} con {4:ropa} y una mascota que es {5:animal}. Comienza el partido. ¡Qué manera de {6:verbo}! El árbitro, que entre semana trabaja de {7:profesion}, pita con {8:objeto}. Minuto número {9:numero}: la grada canta {10:cancion}. Alguien lanza {11:comida}, el balón hace «¡{12:ruido}!» y… ¡gol, punto, jaque o lo que sea! ¡Qué final tan increíble, señoras y señores! Volvemos después de la publicidad con la entrega de trofeos y las entrevistas a pie de campo, si conseguimos encontrar el campo entre tanta emoción.',
  },
  {
    titulo: 'Carrera de obstáculos', clase: 'Retransmisión deportiva',
    texto: 'Arranca la carrera más loca del año, desde {1:lugar} hasta la meta. En cabeza va {2:persona} en {3:transporte}; le persigue {4:animal}, que corre con {5:cuerpo} en alto. Tercera curva: hay un charco lleno de {6:cosas}. ¡Cuidado también con {7:ropa} de color {8:color}! El público no para de {9:verbo}. Queda poco, se nota la cara de {10:cara} en la grada. Y gana… quien lleve {11:objeto}. «¡Otra vez!», grita la afición. Esto ha sido todo, amigos del deporte. Volveremos el año que viene, si es que alguien consigue recoger todo lo que ha quedado por la pista.',
  },
  {
    titulo: 'Manual de tu nuevo robot', clase: 'Instrucciones',
    texto: 'Gracias por comprar el robot ayudante. Antes de encenderlo, colocad {1:objeto} en {2:lugar} y revisad que no haya {3:cosas} cerca. Para activarlo, decid «¡{4:grito}!» y tocadle {5:cuerpo}. El robot hará «¡{6:ruido}!» y empezará a {7:verbo}. Funciona con {8:comida}, nunca con pilas. Si se pone de color {9:color}, es que tiene cara de {10:cara}. No lo dejéis solo con animales desconocidos. En caso de avería, llamad a {11:persona} y esperad {12:adverbio}. Este manual está disponible en doce idiomas, aunque el robot solo entiende el suyo. Conservad el ticket por si decide independizarse.',
  },
  {
    titulo: 'Cómo montar la tienda', clase: 'Instrucciones',
    texto: 'Instrucciones para montar vuestra tienda de campaña. Paso uno: buscad un terreno en {1:lugar}. Paso dos: sacad del saco {2:objeto} y las {3:numero} piezas marcadas, que a veces son menos. Paso tres: clavad las estacas mientras cantáis {4:cancion}. Paso cuatro: si aparece {5:animal}, ofrecedle {6:comida}. Conviene llevar {7:ropa} por si refresca y no {8:verbo} dentro. Para terminar, meted {9:cosas} a modo de colchón. Si todo se cae, gritad «¡{10:grito}!» y pedid ayuda a quien trabaje de {11:profesion}. Felices sueños. Si por la mañana seguís dentro, enhorabuena: habéis montado la tienda mejor que mucha gente con años de acampada.',
  },
  {
    titulo: 'El reportaje del zoo', clase: 'Noticia del telediario',
    texto: 'Conectamos con el zoo de {1:lugar}, donde hoy ha nacido {2:animal} de color {3:color}. Sus cuidadores, que antes trabajaban de {4:profesion}, cuentan que ya sabe {5:verbo}. De momento solo come {6:comida} y duerme sin soltar {7:objeto}. Al verlo, el público exclamó «¡{8:grito}!» y muchos se quedaron con cara de {9:cara}. Para celebrarlo habrá un torneo de {10:deporte} y música: sonará {11:cancion}. El nombre elegido, por votación popular, es {12:persona}. Desde el zoo, informó la redacción. Las visitas empiezan el sábado y se recomienda reservar, porque ya hay cola desde la puerta.',
  },
]
