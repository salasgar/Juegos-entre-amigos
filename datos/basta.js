// ¡Basta!: categorías por dificultad (d: 1 fácil, 2 media, 3 difícil) y letras que entran en cada nivel.
// `e` es el emoji de la categoría, para reconocerla sin leer.
const c = (d, e, t) => ({ t, d, e })

export default {
  categorias: [
    c(1, '🙋', 'Nombre de persona'), c(1, '🐾', 'Animal'), c(1, '🍲', 'Comida'), c(1, '🎨', 'Color'),
    c(1, '🏠', 'Cosa de casa'), c(1, '🧸', 'Juguete'), c(1, '🏫', 'Cosa del colegio'), c(1, '👕', 'Cosa que se lleva puesta'),
    c(1, '🌳', 'Cosa que se ve en la calle'), c(1, '🏖️', 'Cosa de la playa'), c(1, '🍳', 'Cosa de la cocina'),
    c(1, '🧁', 'Algo dulce'), c(1, '🥤', 'Algo que se come o se bebe'), c(1, '🐘', 'Algo muy grande'),
    c(1, '🐜', 'Algo pequeño'), c(1, '🛋️', 'Cosa blanda o suave'), c(1, '🚗', 'Cosa que se mueve'),
    c(1, '🌈', 'Cosa de la naturaleza'),

    c(2, '🌍', 'País'), c(2, '🏙️', 'Ciudad o pueblo'), c(2, '👷', 'Profesión'), c(2, '⚽', 'Deporte'),
    c(2, '🍎', 'Fruta o verdura'), c(2, '👗', 'Prenda de ropa'), c(2, '🚌', 'Medio de transporte'),
    c(2, '🐠', 'Animal del mar'), c(2, '🦁', 'Animal salvaje'), c(2, '🐦', 'Ave'), c(2, '🌷', 'Flor o planta'),
    c(2, '🔨', 'Herramienta'), c(2, '🫀', 'Parte del cuerpo'), c(2, '🪑', 'Mueble'), c(2, '🎲', 'Juego'),
    c(2, '🏬', 'Tienda o lugar del barrio'), c(2, '🎒', 'Cosa que va en una mochila'), c(2, '🧳', 'Cosa para ir de viaje'),
    c(2, '😊', 'Cómo puede ser una persona'), c(2, '🏃', 'Verbo (algo que se hace)'), c(2, '🥗', 'Ingrediente de una ensalada o un guiso'),
    c(2, '🎪', 'Lugar para pasarlo bien'), c(2, '🌦️', 'Algo del tiempo o del cielo'), c(2, '🎁', 'Regalo que te gustaría'),

    c(3, '🌊', 'Río, mar o lago'), c(3, '🏛️', 'Personaje histórico'), c(3, '🎻', 'Instrumento musical'),
    c(3, '📚', 'Título de película o libro'), c(3, '💡', 'Invento'), c(3, '🔠', 'Palabra de más de ocho letras'),
    c(3, '🗺️', 'Monumento o lugar famoso'), c(3, '⛰️', 'Accidente geográfico'), c(3, '🔬', 'Cosa de ciencia'),
    c(3, '🧚', 'Personaje de cuento'), c(3, '🎵', 'Canción'), c(3, '🎭', 'Algo relacionado con el arte'),
    c(3, '🗣️', 'Idioma o gentilicio'), c(3, '💎', 'Material'), c(3, '🩺', 'Cosa de médicos'),
    c(3, '🪐', 'Algo del espacio'), c(3, '🌲', 'Árbol'), c(3, '🦖', 'Animal raro o poco conocido'),
    c(3, '😮', 'Sentimiento o emoción'), c(3, '🏅', 'Cosa de las olimpiadas'), c(3, '🍝', 'Plato de cocina'),
    c(3, '📏', 'Unidad de medida o cosa de matemáticas'), c(3, '🧵', 'Oficio antiguo o artesanía'),
    c(3, '🏰', 'Cosa de la Edad Media'),
  ],
  // Las letras de cada nivel se suman a las de los anteriores. La Ñ, la K, la W y la X no salen.
  letras: {
    2: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'L', 'M', 'P', 'R', 'S', 'T'],
    3: ['H', 'I', 'J', 'N', 'O', 'U', 'V'],
    4: ['Z', 'Q', 'Y'],
  },
}
