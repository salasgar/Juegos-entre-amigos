// Utilidades de texto en español. Puras: valen para motores y vistas.

/** Minúsculas, sin tildes ni signos y con los espacios compactados. La ñ se conserva. */
export function normalizar(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'ñ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** ¿Empieza `palabra` por `letra`? Sin mirar tildes ni mayúsculas; N y Ñ son letras distintas. */
export function empiezaPor(palabra, letra) {
  const l = normalizar(letra)
  return l !== '' && normalizar(palabra).startsWith(l)
}

/** ¿Es la misma respuesta, sin mirar tildes, mayúsculas ni signos? Dos vacías no son iguales. */
export function iguales(a, b) {
  const x = normalizar(a)
  return x !== '' && x === normalizar(b)
}

/** «🐦 animales que vuelan» → { emoji: '🐦', texto: 'animales que vuelan' }. Sin emoji delante, emoji es ''. */
export function separarEmoji(s) {
  const m = String(s ?? '').match(/^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\uFE0F\u200D])+)\s*(.*)$/su)
  return m ? { emoji: m[1], texto: m[2] } : { emoji: '', texto: String(s ?? '') }
}

/** ['Ana', 'Leo', 'Inés'] → «Ana, Leo e Inés». */
export function enumerar(lista) {
  if (lista.length < 2) return lista.join('')
  const ultimo = lista[lista.length - 1]
  const y = /^(i|hi(?!e))/.test(normalizar(ultimo)) ? 'e' : 'y'
  return `${lista.slice(0, -1).join(', ')} ${y} ${ultimo}`
}

/** plural(1, 'punto') → «1 punto»; plural(3, 'punto') → «3 puntos»; plural(2, 'vez', 'veces') → «2 veces». */
export const plural = (n, uno, varios = `${uno}s`) => `${n} ${n === 1 ? uno : varios}`
