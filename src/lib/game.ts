// Regras do modo game, espelhando o banco (20261128130000_game_mode.sql).
// O XP é calculado e pago no Supabase; aqui só se deriva nível, nome e faixa
// para mostrar.

import type { Priority } from '@/types'

export const XP_BY_PRIORITY: Record<Priority, number> = { low: 10, medium: 25, high: 50, urgent: 100 }

// XP para passar de `level` para `level + 1`: 100 no nível 1 e 10% a mais a cada nível.
export function levelCost(level: number): number {
  return Math.round(100 * 1.1 ** (level - 1))
}

// XP total em que `level` começa (nível 1 = 0).
export function levelFloor(level: number): number {
  let total = 0
  for (let current = 1; current < level; current++) total += levelCost(current)
  return total
}

export function levelForXp(xp: number): number {
  let level = 1
  let floor = 0
  while (floor + levelCost(level) <= xp) {
    floor += levelCost(level)
    level++
  }
  return level
}

// Um ganho sobe no máximo um nível: o XP para 1 abaixo do nível seguinte.
export function applyGain(xp: number, amount: number): number {
  return Math.min(xp + amount, levelFloor(levelForXp(xp) + 2) - 1)
}

// Começa aconchegante e vai ficando épico.
const LEVEL_NAMES = [
  'Rascunho',
  'Aprendiz',
  'Escriba',
  'Artesão',
  'Explorador',
  'Aventureiro',
  'Escudeiro',
  'Guardião',
  'Cavaleiro',
  'Alquimista',
  'Mago',
  'Arquimago',
  'Campeão',
  'Herói',
  'Paladino',
  'Mestre das Tarefas',
  'Senhor do Tempo',
  'Lenda',
  'Mito',
  'Imortal',
]

export function levelName(level: number): string {
  if (level <= LEVEL_NAMES.length) return LEVEL_NAMES[Math.max(1, level) - 1]!
  return `Imortal ${level - LEVEL_NAMES.length + 1}`
}

// Cor do líquido da barra por faixa de nível.
export type LevelTier = 'verdant' | 'arcane' | 'ember' | 'gold'

export function levelTier(level: number): LevelTier {
  if (level <= 5) return 'verdant'
  if (level <= 10) return 'arcane'
  if (level <= 15) return 'ember'
  return 'gold'
}

export interface LevelProgress {
  level: number
  name: string
  tier: LevelTier
  // XP dentro do nível atual e tamanho do nível.
  into: number
  span: number
  toNext: number
  ratio: number
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(Math.max(0, xp))
  const into = Math.max(0, xp) - levelFloor(level)
  const span = levelCost(level)
  return { level, name: levelName(level), tier: levelTier(level), into, span, toNext: span - into, ratio: into / span }
}
