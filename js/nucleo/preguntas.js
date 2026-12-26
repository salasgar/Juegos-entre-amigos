// Las preguntas tipo test que comparten La Cumbre y Sabelotodo. Los bancos están en datos/preguntas/<tema>.js.
import arte from '../../datos/preguntas/arte.js'
import ciencia from '../../datos/preguntas/ciencia.js'
import historia from '../../datos/preguntas/historia.js'
import mundo from '../../datos/preguntas/mundo.js'
import naturaleza from '../../datos/preguntas/naturaleza.js'
import ocio from '../../datos/preguntas/ocio.js'

export const TEMAS = [
  { id: 'naturaleza', nombre: 'Naturaleza y animales', icono: '🌿', color: '#3DBB5C' },
  { id: 'mundo', nombre: 'Geografía y mundo', icono: '🌍', color: '#4F9DF3' },
  { id: 'historia', nombre: 'Historia y personajes', icono: '🏛️', color: '#FFC53D' },
  { id: 'ciencia', nombre: 'Ciencia, cuerpo y tecnología', icono: '🔬', color: '#19B5A5' },
  { id: 'arte', nombre: 'Arte, cuentos, música y cine', icono: '🎨', color: '#E86BC4' },
  { id: 'ocio', nombre: 'Deportes, juegos y vida diaria', icono: '⚽', color: '#F5822F' },
]

export const infoTema = (id) => TEMAS.find((t) => t.id === id)

export const BANCOS = { naturaleza, mundo, historia, ciencia, arte, ocio }

/**
 * Una pregunta lista para enseñar: { tema, nivel, d, p, opciones (barajadas), correcta (índice), e }.
 * - Sin `tema`, uno al azar. `d` (1-3) es la dificultad dentro del nivel: si no hay ninguna de esa, vale otra.
 * - `evitar`: enunciados (`p`) que ya han salido en esta partida. Si no queda otra, se repite.
 * - `bancos`: solo para las pruebas, un banco falso con la misma forma que BANCOS.
 */
export function pedirPregunta({ nivel, tema, d, ctx, evitar = [], bancos = BANCOS }) {
  const conAlguna = Object.keys(bancos).filter((t) => bancos[t]?.[nivel]?.length)
  const elTema = conAlguna.includes(tema) ? tema : ctx.azar.elegir(conAlguna)
  const todas = bancos[elTema][nivel]
  const nuevas = todas.filter((q) => !evitar.includes(q.p))
  const candidatas = [nuevas.filter((q) => q.d === d), nuevas, todas.filter((q) => q.d === d), todas].find((l) => l.length)
  const q = ctx.elegir(`preguntas.${elTema}.${nivel}`, candidatas)
  const opciones = ctx.azar.barajar(q.o)
  return { tema: elTema, nivel, d: q.d, p: q.p, opciones, correcta: opciones.indexOf(q.o[0]), e: q.e ?? '' }
}
