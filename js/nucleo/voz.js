// Leer en voz alta en español. `decir()` siempre acaba: al terminar la frase o, si no hay voz (o está apagada en los
// ajustes), tras el tiempo que tardaría una persona en leerla. Así un juego puede esperar a la lectura sin quedarse
// colgado nunca.
import { ajustes } from './ajustes.js'

let enCurso = null

const sintesis = () => (typeof window !== 'undefined' ? window.speechSynthesis : undefined)

/**
 * Lee `texto` (los emojis se saltan). Promesa → `true` cuando acaba; `false` si la corta `callar()` u otro `decir()`.
 */
export function decir(texto, { velocidad = 0.95 } = {}) {
  callar()
  const limpio = String(texto)
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ' ')
    .replace(/_{2,}/g, ' algo ')
    .replace(/\s+/g, ' ')
    .trim()
  const estimado = globalThis.__pruebas?.vozMs ?? 900 + limpio.length * 65

  return new Promise((resolver) => {
    const turno = { acabar, espera: null }
    enCurso = turno
    function acabar(entera) {
      if (enCurso === turno) enCurso = null
      clearTimeout(turno.espera)
      resolver(entera)
    }

    const s = sintesis()
    if (!limpio || !s || !ajustes().voz || globalThis.__pruebas) {
      turno.espera = setTimeout(acabar, limpio ? estimado : 0, true)
      return
    }
    // Si la voz no arranca (iPhone sin toque previo, móvil sin voces), se sigue con el tiempo estimado.
    turno.espera = setTimeout(acabar, estimado + 1500, true)
    try {
      const frase = new SpeechSynthesisUtterance(limpio)
      frase.lang = 'es-ES'
      frase.rate = velocidad
      const voz = vozEspanola(s)
      if (voz) frase.voice = voz
      frase.onstart = () => {
        clearTimeout(turno.espera)
        turno.espera = setTimeout(acabar, estimado * 2.5 + 3000, true)
      }
      frase.onend = () => acabar(true)
      turno.frase = frase // sin esta referencia, Chrome puede olvidarse de avisar del final
      s.speak(frase)
    } catch { /* ya hay un tiempo de salida puesto */ }
  })
}

export function callar() {
  enCurso?.acabar(false)
  try { sintesis()?.cancel() } catch { /* sin voz */ }
}

/** Hay que llamarla dentro de un toque para que el iPhone deje hablar después (lo hace la aplicación). */
export function desbloquearVoz() {
  try {
    const s = sintesis()
    if (s && !s.speaking && !globalThis.__pruebas) s.speak(new SpeechSynthesisUtterance(''))
  } catch { /* sin voz */ }
}

function vozEspanola(s) {
  const voces = s.getVoices().filter((v) => /^es\b/i.test(v.lang.replace('_', '-')))
  const deEspana = voces.filter((v) => /^es-ES/i.test(v.lang.replace('_', '-')))
  const mejor = (lista) => lista.find((v) => /enhanced|premium|google|mejorada/i.test(v.name)) ?? lista.find((v) => v.default) ?? lista[0]
  return mejor(deEspana) ?? mejor(voces)
}
