import type { CompanionAnim, CompanionModel } from './companionSprites.ts'

// Companheiros detalhados, desenhados em imagens (PNG) em vez da grade 16×24.
// Os quadros ficam em public/companions/<modelo>/, todos na mesma tela por
// modelo (ART_SIZE), com os pés na borda de baixo. Equipamentos e acessórios
// não são desenhados sobre eles.

export const ART_HEIGHT = 262

// Quantos pixels da arte cabem em 1 pixel da grade antiga: a ×3 da grade
// antiga (72 px de altura) a arte aparece a 0,75 (cerca de 196 px de altura).
export const ART_PER_GRID_PIXEL = 4

export interface ArtFrame {
  src: string
  // Deslocamento vertical, em pixels da arte (pulinho da comemoração).
  dy: number
  // Espelhada na horizontal: os passos foram desenhados virados para a
  // direita, e o companheiro entra pela direita andando para a esquerda.
  flip: boolean
}

type ArtSet = Record<CompanionAnim, string[]>

// Todos seguem a mesma sequência: respira nos quadros do meio e pisca no
// último (como na grade antiga).
const FRAMES: ArtSet = {
  idle: ['idle', 'idle-breath', 'idle-breath', 'idle-blink'],
  walk: ['walk-1', 'walk-2', 'walk-3', 'walk-4'],
  celebrate: ['celebrate', 'celebrate', 'celebrate', 'celebrate'],
  sleep: ['sleep', 'sleep', 'sleep-breath', 'sleep-breath'],
}

const ART: Partial<Record<CompanionModel, ArtSet>> = { broto: FRAMES, musgo: FRAMES, brasa: FRAMES, ferro: FRAMES, lume: FRAMES, coral: FRAMES }

// Largura da tela de cada modelo (os passos do Musgo, com o manto, são mais largos).
const ART_WIDTH: Partial<Record<CompanionModel, number>> = { broto: 150, musgo: 180, brasa: 180, ferro: 210, lume: 180, coral: 230 }

export function companionArtWidth(model: CompanionModel): number {
  return ART_WIDTH[model] ?? 150
}

const HOP = 10

// Recorte da cabeça (chapéu e rosto) no quadro parado, em pixels da arte, para
// os retratos pequenos (card da barra lateral).
export interface ArtBox { x: number; y: number; w: number; h: number }
const HEAD: Partial<Record<CompanionModel, ArtBox>> = {
  broto: { x: 24, y: 2, w: 100, h: 76 },
  musgo: { x: 39, y: 4, w: 100, h: 70 },
  brasa: { x: 40, y: 6, w: 100, h: 70 },
  ferro: { x: 45, y: 8, w: 100, h: 70 },
  lume: { x: 43, y: 14, w: 100, h: 70 },
  coral: { x: 62, y: 12, w: 100, h: 70 },
}

export function companionArtHead(model: CompanionModel): ArtBox {
  return HEAD[model] ?? { x: 0, y: 0, w: companionArtWidth(model), h: Math.round(ART_HEIGHT * 0.3) }
}

export function hasCompanionArt(model: CompanionModel): boolean {
  return model in ART
}

export function companionArtFrame(model: CompanionModel, anim: CompanionAnim, frame: number): ArtFrame | null {
  const set = ART[model]
  if (!set) return null
  const names = set[anim]
  const f = ((frame % names.length) + names.length) % names.length
  return {
    src: `/companions/${model}/${names[f]}.png`,
    dy: anim === 'celebrate' && f % 2 === 1 ? -HOP : 0,
    flip: anim === 'walk',
  }
}

// Todos os arquivos de um modelo (para carregar de uma vez e não piscar na troca).
export function companionArtSources(model: CompanionModel): string[] {
  const set = ART[model]
  if (!set) return []
  return [...new Set(Object.values(set).flat())].map((name) => `/companions/${model}/${name}.png`)
}
