// Regras do modo game, espelhando o banco (20261128130000_game_mode.sql).
// O XP é calculado e pago no Supabase; aqui só se deriva nível, nome e faixa
// para mostrar.

import type { Priority } from '@/types'

export const XP_BY_PRIORITY: Record<Priority, number> = { low: 10, medium: 25, high: 50, urgent: 100 }

// Nível máximo (o mesmo de game_level_for_xp no banco).
export const MAX_LEVEL = 100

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
  while (level < MAX_LEVEL && floor + levelCost(level) <= xp) {
    floor += levelCost(level)
    level++
  }
  return level
}

// Um ganho sobe no máximo um nível: o XP para 1 abaixo do nível seguinte.
export function applyGain(xp: number, amount: number): number {
  return Math.min(xp + amount, levelFloor(levelForXp(xp) + 2) - 1)
}

// Começa aconchegante e vai ficando épico. Um nome por nível, sem repetir.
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
  // 21 a 30
  'Renascido',
  'Vidente',
  'Oráculo',
  'Druida Ancestral',
  'Caçador de Relíquias',
  'Domador de Feras',
  'Montador de Dragões',
  'Quebra-Feitiços',
  'Lâmina Rúnica',
  'Semideus',
  // 31 a 40
  'Andarilho das Brumas',
  'Voz dos Ventos',
  'Coração de Fogo',
  'Punho de Pedra',
  'Filho da Tempestade',
  'Portador do Trovão',
  'Regente das Marés',
  'Alma de Gelo',
  'Fúria Vulcânica',
  'Titã',
  // 41 a 50
  'Colosso',
  'Fênix',
  'Leviatã',
  'Quimera',
  'Grifo Dourado',
  'Basilisco',
  'Behemoth',
  'Hidra',
  'Dragão Ancião',
  'Rei dos Dragões',
  // 51 a 60
  'Sombra da Lua',
  'Arauto da Aurora',
  'Crepúsculo Vivo',
  'Eclipse',
  'Caminhante Lunar',
  'Lança Solar',
  'Cometa',
  'Estrela Cadente',
  'Chuva de Meteoros',
  'Domador de Estrelas',
  // 61 a 70
  'Navegante Astral',
  'Constelação',
  'Supernova',
  'Nebulosa',
  'Pulsar',
  'Quasar',
  'Buraco Negro',
  'Viajante do Vazio',
  'Horizonte de Eventos',
  'Soberano das Galáxias',
  // 71 a 80
  'Ferreiro de Mundos',
  'Escultor de Planetas',
  'Tecelão do Destino',
  'Juiz das Almas',
  'Arquiteto do Cosmos',
  'Relojoeiro das Eras',
  'Dobrador da Realidade',
  'Devorador de Sóis',
  'Sonhador de Universos',
  'Divindade',
  // 81 a 90
  'Serafim',
  'Arcanjo',
  'Trono Celeste',
  'Chama Sagrada',
  'Verbo Criador',
  'Luz Primeira',
  'Panteão',
  'Imperador do Olimpo',
  'Eternidade',
  'Primordial',
  // 91 a 100
  'Caos Original',
  'Silêncio Cósmico',
  'Paradoxo',
  'Infinito',
  'Além do Tempo',
  'Origem de Tudo',
  'Último Enigma',
  'Onisciente',
  'Onipotente',
  'Absoluto',
]

export function levelName(level: number): string {
  return LEVEL_NAMES[Math.min(MAX_LEVEL, Math.max(1, level)) - 1]!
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
  // Nível máximo: barra cheia, sem próximo nível.
  max: boolean
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(Math.max(0, xp))
  const span = levelCost(level)
  const max = level === MAX_LEVEL
  const into = max ? span : Math.max(0, xp) - levelFloor(level)
  return { level, name: levelName(level), tier: levelTier(level), into, span, toNext: span - into, ratio: into / span, max }
}
