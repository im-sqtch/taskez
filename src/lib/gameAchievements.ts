// Conquistas e sequência do modo game. Quem libera é o banco
// (game_check_achievements, mesmos códigos); aqui ficam os nomes, textos e o
// cálculo do progresso para mostrar.

export type AchievementCategory = 'tasks' | 'priority' | 'focus' | 'habits' | 'streak' | 'water' | 'level'

export interface AchievementStats {
  tasks: number
  urgent: number
  high: number
  subtasks: number
  focus: number
  bestDay: number
  early: boolean
  late: boolean
  weekend: boolean
  bestStreak: number
  level: number
  // Maior sequência de dias com a meta de água batida.
  waterBestStreak: number
}

export interface Achievement {
  code: string
  name: string
  description: string
  category: AchievementCategory
  // Meta numérica (sem meta: conquista de sim ou não).
  target?: number
  value: (stats: AchievementStats) => number
}

const flag = (value: boolean) => (value ? 1 : 0)

export const ACHIEVEMENTS: Achievement[] = [
  { code: 'first_task', name: 'Primeiro passo', description: 'Conclua sua primeira tarefa no prazo.', category: 'tasks', target: 1, value: (s) => s.tasks },
  { code: 'tasks_10', name: 'Pegando o ritmo', description: 'Conclua 10 tarefas no prazo.', category: 'tasks', target: 10, value: (s) => s.tasks },
  { code: 'tasks_50', name: 'Mão na massa', description: 'Conclua 50 tarefas no prazo.', category: 'tasks', target: 50, value: (s) => s.tasks },
  { code: 'tasks_100', name: 'Centena', description: 'Conclua 100 tarefas no prazo.', category: 'tasks', target: 100, value: (s) => s.tasks },
  { code: 'tasks_500', name: 'Incansável', description: 'Conclua 500 tarefas no prazo.', category: 'tasks', target: 500, value: (s) => s.tasks },
  { code: 'urgent_1', name: 'Apagando incêndio', description: 'Conclua uma tarefa urgente no prazo.', category: 'priority', target: 1, value: (s) => s.urgent },
  { code: 'urgent_10', name: 'Bombeiro', description: 'Conclua 10 tarefas urgentes no prazo.', category: 'priority', target: 10, value: (s) => s.urgent },
  { code: 'high_25', name: 'Prioridades em ordem', description: 'Conclua 25 tarefas de prioridade alta no prazo.', category: 'priority', target: 25, value: (s) => s.high },
  { code: 'subtasks_25', name: 'Passo a passo', description: 'Conclua 25 subtarefas no prazo.', category: 'tasks', target: 25, value: (s) => s.subtasks },
  { code: 'focus_1', name: 'Primeiro foco', description: 'Complete uma sessão de foco.', category: 'focus', target: 1, value: (s) => s.focus },
  { code: 'focus_25', name: 'Mente afiada', description: 'Complete 25 sessões de foco.', category: 'focus', target: 25, value: (s) => s.focus },
  { code: 'day_5', name: 'Dia produtivo', description: 'Conclua 5 tarefas no prazo no mesmo dia.', category: 'habits', target: 5, value: (s) => s.bestDay },
  { code: 'early_bird', name: 'Madrugador', description: 'Conclua uma tarefa antes das 8h.', category: 'habits', value: (s) => flag(s.early) },
  { code: 'night_owl', name: 'Coruja', description: 'Conclua uma tarefa depois das 22h.', category: 'habits', value: (s) => flag(s.late) },
  { code: 'weekend', name: 'Sem folga', description: 'Conclua uma tarefa num sábado ou domingo.', category: 'habits', value: (s) => flag(s.weekend) },
  { code: 'streak_3', name: 'Aquecendo', description: 'Faça uma sequência de 3 dias.', category: 'streak', target: 3, value: (s) => s.bestStreak },
  { code: 'streak_7', name: 'Uma semana inteira', description: 'Faça uma sequência de 7 dias.', category: 'streak', target: 7, value: (s) => s.bestStreak },
  { code: 'streak_30', name: 'Hábito formado', description: 'Faça uma sequência de 30 dias.', category: 'streak', target: 30, value: (s) => s.bestStreak },
  { code: 'streak_100', name: 'Lendário', description: 'Faça uma sequência de 100 dias.', category: 'streak', target: 100, value: (s) => s.bestStreak },
  { code: 'water_1', name: 'Primeiro gole', description: 'Bata a meta de água de um dia.', category: 'water', target: 1, value: (s) => s.waterBestStreak },
  { code: 'water_7', name: 'Bem hidratado', description: 'Bata a meta de água 7 dias seguidos.', category: 'water', target: 7, value: (s) => s.waterBestStreak },
  { code: 'water_30', name: 'Fonte inesgotável', description: 'Bata a meta de água 30 dias seguidos.', category: 'water', target: 30, value: (s) => s.waterBestStreak },
  { code: 'level_5', name: 'Explorador', description: 'Chegue ao nível 5.', category: 'level', target: 5, value: (s) => s.level },
  { code: 'level_10', name: 'Alquimista', description: 'Chegue ao nível 10.', category: 'level', target: 10, value: (s) => s.level },
  { code: 'level_20', name: 'Imortal', description: 'Chegue ao nível 20.', category: 'level', target: 20, value: (s) => s.level },
  { code: 'level_50', name: 'Rei dos Dragões', description: 'Chegue ao nível 50.', category: 'level', target: 50, value: (s) => s.level },
  { code: 'level_100', name: 'Absoluto', description: 'Chegue ao nível 100.', category: 'level', target: 100, value: (s) => s.level },
]

export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  tasks: 'Tarefas',
  priority: 'Prioridades',
  focus: 'Foco',
  habits: 'Hábitos',
  streak: 'Sequência',
  water: 'Hidratação',
  level: 'Nível',
}

export function achievementByCode(code: string): Achievement | undefined {
  return ACHIEVEMENTS.find((achievement) => achievement.code === code)
}

export function achievementProgress(achievement: Achievement, stats: AchievementStats) {
  const target = achievement.target ?? 1
  const value = Math.min(target, achievement.value(stats))
  return { value, target, ratio: value / target }
}

// "UTC-3" -> -3 (mesma regra do banco, profile_utc_offset_hours).
export function utcOffsetHours(timezone: string | undefined): number {
  const match = /^UTC([+-]\d{1,2})$/.exec(timezone ?? '')
  return match ? Number(match[1]) : 0
}

export interface XpEventRow {
  source: string
  detail: string | null
  created_at: string
}

// Mesmas contas do banco, a partir dos eventos de XP do jogador.
export function statsFromEvents(events: XpEventRow[], offsetHours: number, bestStreak: number, level: number, waterBestStreak = 0): AchievementStats {
  const stats: AchievementStats = { tasks: 0, urgent: 0, high: 0, subtasks: 0, focus: 0, bestDay: 0, early: false, late: false, weekend: false, bestStreak, level, waterBestStreak }
  const perDay = new Map<string, number>()
  for (const event of events) {
    const local = new Date(new Date(event.created_at).getTime() + offsetHours * 3600_000)
    const hour = local.getUTCHours()
    const weekday = local.getUTCDay()
    if (event.source === 'task') {
      stats.tasks++
      if (event.detail === 'urgent') stats.urgent++
      if (event.detail === 'high') stats.high++
      const day = local.toISOString().slice(0, 10)
      perDay.set(day, (perDay.get(day) ?? 0) + 1)
    }
    if (event.source === 'subtask') stats.subtasks++
    if (event.source === 'focus') stats.focus++
    if (event.source === 'task' || event.source === 'subtask') {
      if (hour < 8) stats.early = true
      if (hour >= 22) stats.late = true
      if (weekday === 0 || weekday === 6) stats.weekend = true
    }
  }
  stats.bestDay = Math.max(0, ...perDay.values())
  return stats
}

export interface StreakState {
  current: number
  best: number
  // "AAAA-MM-DD" do último dia que contou.
  lastDay: string | null
  freezes: number
}

export interface LiveStreak {
  count: number
  // Hoje já contou.
  doneToday: boolean
  // Ainda não contou hoje, mas a sequência continua se contar (ou se houver congelamento).
  atRisk: boolean
  // Dias perdidos que os congelamentos vão cobrir.
  freezesNeeded: number
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

// A sequência como ela está hoje: o banco só atualiza quando há atividade,
// então um dia sem nada quebra a sequência "por fora" até a próxima tarefa.
export function liveStreak(streak: StreakState, today: string): LiveStreak {
  if (!streak.lastDay || streak.current === 0) return { count: 0, doneToday: false, atRisk: false, freezesNeeded: 0 }
  const gap = daysBetween(streak.lastDay, today)
  if (gap <= 0) return { count: streak.current, doneToday: true, atRisk: false, freezesNeeded: 0 }
  const missed = gap - 1
  if (missed <= streak.freezes) return { count: streak.current, doneToday: false, atRisk: true, freezesNeeded: missed }
  return { count: 0, doneToday: false, atRisk: false, freezesNeeded: 0 }
}
