// Sons do modo game, sintetizados na hora (onda quadrada, estilo 8 bits):
// nada de arquivo para baixar. Só tocam depois de um toque ou clique do
// usuário, que é quando o navegador libera o áudio.

let context: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}

// Pacote de som escolhido na loja: muda o timbre de todos os sons.
type SoundPack = 'classic' | 'bell' | 'arcade'
let pack: SoundPack = 'classic'

export function setSoundPack(next: SoundPack) {
  pack = next
}

function tone(ctx: AudioContext, baseFrequency: number, start: number, baseDuration: number, baseVolume = 0.06, baseType: OscillatorType = 'square') {
  let frequency = baseFrequency
  let duration = baseDuration
  let volume = baseVolume
  let type = baseType
  if (pack === 'bell') {
    // Sininho: senoide uma oitava acima, soando por mais tempo.
    type = 'sine'
    frequency *= 2
    duration *= 2.2
    volume *= 1.4
  } else if (pack === 'arcade') {
    // Fliperama: dente de serra, uma oitava abaixo.
    type = 'sawtooth'
    frequency /= 2
    volume *= 0.6
  }
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain).connect(ctx.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

// Moedinha: duas notas rápidas subindo.
export function playXpGain() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  tone(ctx, 988, now, 0.08)
  tone(ctx, 1319, now + 0.08, 0.22)
}

// XP devolvido: duas notas descendo, mais graves.
export function playXpLoss() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  tone(ctx, 392, now, 0.1, 0.05, 'triangle')
  tone(ctx, 294, now + 0.1, 0.2, 0.05, 'triangle')
}

// Subiu de nível: arpejo e uma nota longa no fim.
export function playLevelUp() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = [523, 659, 784, 1047]
  notes.forEach((frequency, index) => tone(ctx, frequency, now + index * 0.09, 0.12))
  tone(ctx, 1319, now + notes.length * 0.09, 0.45, 0.05)
  tone(ctx, 659, now + notes.length * 0.09, 0.45, 0.03, 'triangle')
}

// Companheiro chegando para falar: dois "blips" suaves.
export function playChirp() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  tone(ctx, 660, now, 0.06, 0.035, 'triangle')
  tone(ctx, 880, now + 0.07, 0.08, 0.035, 'triangle')
}

// Conquista liberada: três notas brilhantes.
export function playAchievement() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  tone(ctx, 784, now, 0.1, 0.05)
  tone(ctx, 1047, now + 0.1, 0.1, 0.05)
  tone(ctx, 1568, now + 0.2, 0.3, 0.045)
}

// Prévia de um pacote na loja, sem trocar o escolhido.
export function previewSoundPack(preview: SoundPack) {
  const current = pack
  pack = preview
  playXpGain()
  pack = current
}

// Baú ganho: tilintar de duas notas e um brilho no fim.
export function playChest() {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime
  tone(ctx, 523, now, 0.08, 0.05, 'triangle')
  tone(ctx, 784, now + 0.08, 0.08, 0.05, 'triangle')
  tone(ctx, 1175, now + 0.16, 0.25, 0.04)
}
