// Dilo con emojis: los títulos que hay que contar, por nivel (el del grupo, sin contar a los peques: no hay nivel 1), con su
// clase. En una sala, las respuestas falsas salen de la misma clase: hacen falta 10 o más de cada una.
const CUENTOS = [
  'Caperucita Roja', 'Los tres cerditos', 'El patito feo', 'Pinocho', 'Blancanieves', 'La Cenicienta', 'Hansel y Gretel', 'Peter Pan', 'La sirenita',
  'El gato con botas', 'Aladino y la lámpara maravillosa', 'La bella durmiente', 'Las habichuelas mágicas', 'El flautista de Hamelín', 'Ricitos de Oro',
  'La ratita presumida', 'Alicia en el país de las maravillas', 'La liebre y la tortuga', 'La cigarra y la hormiga', 'El libro de la selva',
].map((t) => ({ t, c: 'Cuento' }))

export default {
  2: [
    ...CUENTOS,
    ...[
      'Una fiesta de cumpleaños', 'Un día de lluvia', 'Ir al dentista', 'Una excursión al zoo', 'Hacer los deberes', 'Dormir en una tienda de campaña',
      'Perder el autobús', 'El último día de cole', 'Hacer una tarta', 'Aprender a montar en bici', 'Un partido de fútbol', 'Una tarde de piscina',
      'Ver una película con palomitas', 'Buscar un tesoro', 'Lavar al perro', 'Una noche de tormenta', 'Un viaje en avión', 'Un muñeco de nieve que se derrite',
      'Una carrera de caracoles', 'Un concierto de rock',
    ].map((t) => ({ t, c: 'Cosas que pasan' })),
  ],
  3: [
    ...CUENTOS,
    ...[
      'Titanic', 'Tiburón', 'El rey león', 'Buscando a Nemo', 'Ratatouille', 'King Kong', 'Toy Story', 'Frozen', 'Parque Jurásico',
      'Harry Potter y la piedra filosofal', 'El señor de los anillos', 'Spider-Man', 'Cazafantasmas', 'Up', 'Coco', 'La guerra de las galaxias', 'Piratas del Caribe',
      'Solo en casa', 'La bella y la bestia', 'Los juegos del hambre',
    ].map((t) => ({ t, c: 'Película' })),
    ...[
      'Quedarse sin batería', 'Un examen sorpresa', 'Llegar tarde a clase', 'Una mudanza', 'Quemar la comida', 'Un selfi que sale mal', 'Dormirse en el tren',
      'Una noche sin wifi', 'Perder las llaves', 'Un atasco en vacaciones', 'Pisar una caca de perro', 'Una sorpresa que se estropea',
    ].map((t) => ({ t, c: 'Cosas que pasan' })),
  ],
  4: [
    ...[
      'A quien madruga, Dios le ayuda', 'Más vale pájaro en mano que ciento volando', 'Perro ladrador, poco mordedor', 'En casa del herrero, cuchillo de palo',
      'No es oro todo lo que reluce', 'A caballo regalado, no le mires el diente', 'En boca cerrada no entran moscas', 'Camarón que se duerme se lo lleva la corriente',
      'Ojos que no ven, corazón que no siente', 'Cuando el río suena, agua lleva', 'Al mal tiempo, buena cara', 'Quien tiene un amigo tiene un tesoro',
      'Las paredes oyen', 'Aunque la mona se vista de seda, mona se queda', 'Por la boca muere el pez', 'Dos no discuten si uno no quiere',
      'Cuando el gato no está, los ratones bailan', 'Agua que no has de beber, déjala correr', 'De noche, todos los gatos son pardos', 'Poderoso caballero es don Dinero',
    ].map((t) => ({ t, c: 'Refrán' })),
    ...[
      'La vuelta al mundo en ochenta días', 'Veinte mil leguas de viaje submarino', 'El viejo y el mar', 'Romeo y Julieta', 'Don Quijote de la Mancha', 'Moby Dick',
      'La isla del tesoro', 'Cien años de soledad', 'La guerra de los mundos', 'El principito', 'Drácula', 'Frankenstein', 'Los tres mosqueteros', 'La metamorfosis',
      'Viaje al centro de la Tierra', 'Robinson Crusoe', 'El fantasma de la ópera', 'La Odisea',
    ].map((t) => ({ t, c: 'Libro' })),
    ...[
      'Cantando bajo la lluvia', 'Con la muerte en los talones', 'El silencio de los corderos', 'Regreso al futuro', 'La ventana indiscreta', 'Lo que el viento se llevó',
      'Doce hombres sin piedad', 'Desayuno con diamantes', 'El planeta de los simios', 'Atrapado en el tiempo', 'Los pájaros', 'Un pez llamado Wanda',
      'Tiempos modernos', 'Memorias de África',
    ].map((t) => ({ t, c: 'Película' })),
  ],
}

/** La paleta: emojis que sirven para contar casi cualquier cosa, agrupados para encontrarlos. */
export const PALETA = [
  '👧', '👦', '👩', '👨', '👵', '👴', '👶', '👑', '🤴', '👸', '🧙', '🧚', '🧜', '🦸', '🕵️', '👻', '🤖', '👽', '💀', '🧛', '🧟', '🤡',
  '😀', '😂', '😍', '😭', '😡', '😱', '😴', '🤢', '🤔', '🤫', '🤥', '🥶', '🥵', '👀', '👂', '👄', '👃', '✋', '👍', '👎', '👊', '🙏', '🦶', '🧠', '🦷',
  '🐶', '🐱', '🐭', '🐰', '🐺', '🐻', '🦁', '🐵', '🐴', '🐷', '🐔', '🐦', '🦆', '🐸', '🐍', '🐢', '🐌', '🐜', '🐝', '🪰', '🦋', '🐟', '🦈', '🐳', '🦐', '🦖', '🐉',
  '🌳', '🌹', '🌱', '🍎', '🍌', '🍞', '🧀', '🍗', '🍕', '🎂', '🍿', '🍬', '☕', '🍷', '🥄', '🔪', '🍽️',
  '☀️', '🌙', '⭐', '☁️', '🌧️', '⚡', '❄️', '🔥', '💧', '🌊', '💨', '🌈', '🌍', '⛰️', '🏝️', '🌋',
  '🏠', '🏰', '🏫', '🏥', '🎪', '⛺', '🚗', '🚌', '🚂', '✈️', '🚀', '🚢', '⛵', '🚲', '🎈', '🛸', '🚦',
  '⚽', '🏊', '🏃', '💃', '🎤', '🎵', '🎸', '🎬', '📺', '📱', '🔋', '💻', '📚', '✏️', '📷', '🎁', '🧸', '🗡️', '💣', '🏴‍☠️', '🗺️', '💎', '💰', '🪙', '💍', '🔑', '🚪', '🪟',
  '🪑', '🛏️', '🛁', '🧹', '🪞', '🕯️', '⏰', '⏳', '👠', '👗', '🎩', '🧢', '🥾', '👓', '🌂', '⚔️', '❤️', '💔', '❓', '❗', '❌', '✅', '➡️', '⬆️', '⬇️', '🔁', '🚫', '➕',
  '0️⃣', '1️⃣', '2️⃣', '3️⃣', '7️⃣', '8️⃣', '💯',
]
