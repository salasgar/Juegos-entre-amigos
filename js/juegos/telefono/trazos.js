// Los dibujos como trazos: `[{ c: color, g: grosor, p: [x0, y0, x1, y1, …] }]`, con coordenadas enteras de 0 a 1000.
// Lógica pura: la usan el motor (para no fiarse de lo que llega) y el lienzo.

export const LADO = 1000
export const COLORES = ['#1d1a33', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#8d5524']
export const GROSORES = [10, 30]
/** Separación mínima entre dos puntos guardados. */
export const PASO_MINIMO = 10
/** Tope de un dibujo en JSON: tiene que caber en una acción (20 KB) con lo que la envuelve. */
export const TOPE = 18_000

const acotar = (n) => Math.min(LADO, Math.max(0, Math.round(n)))

/** Añade un punto a la lista si está a `PASO_MINIMO` o más del último. Devuelve la misma lista si no. */
export function anadirPunto(p, x, y) {
  const a = acotar(x)
  const b = acotar(y)
  const n = p.length
  if (n && Math.hypot(a - p[n - 2], b - p[n - 1]) < PASO_MINIMO) return p
  return [...p, a, b]
}

export const medir = (trazos) => JSON.stringify(trazos).length

/** ¿Cabe este trazo más? */
export const cabe = (trazos, trazo) => medir([...trazos, trazo]) <= TOPE

const coordenada = (n) => Number.isInteger(n) && n >= 0 && n <= LADO

/** ¿Es un dibujo como es debido? Vacío vale. */
export function validar(trazos) {
  return Array.isArray(trazos)
    && trazos.every((t) => t && Number.isInteger(t.c) && t.c >= 0 && t.c < COLORES.length
      && Number.isInteger(t.g) && t.g >= 0 && t.g < GROSORES.length
      && Array.isArray(t.p) && t.p.length >= 2 && t.p.length % 2 === 0 && t.p.every(coordenada))
    && medir(trazos) <= TOPE
}

/** Copia solo con lo que se guarda (por si llega algo de más). */
export const limpiar = (trazos) => trazos.map(({ c, g, p }) => ({ c, g, p: [...p] }))
