// Sonidos hechos con Web Audio, sin ficheros. En el móvil solo suenan después del primer toque: `desbloquear()` lo
// llama la aplicación en ese primer toque. Si algo falla, silencio: nunca un error.
import { ajustes } from './ajustes.js'

let audio = null

export function desbloquear() {
  try {
    const Contexto = window.AudioContext ?? window.webkitAudioContext
    audio ??= Contexto ? new Contexto() : null
    if (audio && audio.state !== 'running') audio.resume().catch(() => {})
  } catch { audio = null }
}

/** sonar('tic' | 'toque' | 'acierto' | 'fallo' | 'bocina' | 'explosion' | 'fanfarria' | 'redoble') */
export function sonar(nombre) {
  if (typeof window === 'undefined' || !audio || audio.state !== 'running' || !ajustes().sonido) return
  try { SONIDOS[nombre]?.(audio.currentTime + 0.01) } catch { /* silencio */ }
}

const SONIDOS = {
  tic: (t) => nota(t, 1100, 0.05, { tipo: 'square', volumen: 0.12 }),
  toque: (t) => nota(t, 520, 0.06, { volumen: 0.12, hasta: 700 }),
  acierto(t) {
    nota(t, 660, 0.12)
    nota(t + 0.11, 880, 0.12)
    nota(t + 0.22, 1320, 0.25)
  },
  fallo(t) {
    nota(t, 330, 0.18, { tipo: 'triangle', volumen: 0.35 })
    nota(t + 0.17, 233, 0.35, { tipo: 'triangle', volumen: 0.35 })
  },
  bocina(t) {
    for (const f of [196, 247, 294]) nota(t, f, 0.7, { tipo: 'sawtooth', volumen: 0.14 })
  },
  explosion(t) {
    ruido(t, 1.3, 900, 60, 0.9)
    nota(t, 120, 0.9, { volumen: 0.6, hasta: 28 })
  },
  fanfarria(t) {
    ;[523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => {
      const cuando = [0, 0.12, 0.24, 0.36, 0.56, 0.76, 0.9, 1.04][i]
      nota(t + cuando, f, i === 7 ? 0.7 : 0.16, { tipo: 'triangle', volumen: 0.35 })
    })
  },
  redoble(t) {
    for (let i = 0; i < 24; i++) ruido(t + i * 0.05, 0.05, 2500, 1200, 0.1 + i * 0.012)
  },
}

function nota(t, frecuencia, duracion, { tipo = 'sine', volumen = 0.3, hasta } = {}) {
  const osc = audio.createOscillator()
  osc.type = tipo
  osc.frequency.setValueAtTime(frecuencia, t)
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + duracion)
  osc.connect(envolvente(t, duracion, volumen))
  osc.start(t)
  osc.stop(t + duracion + 0.05)
}

function ruido(t, duracion, desde, hasta, volumen) {
  const muestras = audio.createBuffer(1, Math.ceil(audio.sampleRate * duracion), audio.sampleRate)
  const datos = muestras.getChannelData(0)
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1
  const fuente = audio.createBufferSource()
  fuente.buffer = muestras
  const filtro = audio.createBiquadFilter()
  filtro.type = 'lowpass'
  filtro.frequency.setValueAtTime(desde, t)
  filtro.frequency.exponentialRampToValueAtTime(hasta, t + duracion)
  fuente.connect(filtro)
  filtro.connect(envolvente(t, duracion, volumen))
  fuente.start(t)
}

function envolvente(t, duracion, volumen) {
  const ganancia = audio.createGain()
  ganancia.gain.setValueAtTime(0.0001, t)
  ganancia.gain.exponentialRampToValueAtTime(volumen, t + 0.012)
  ganancia.gain.exponentialRampToValueAtTime(0.0001, t + duracion)
  ganancia.connect(audio.destination)
  return ganancia
}
