// Falas prontas do companheiro do modo game: tom calmo, frases curtas, sempre
// a partir do que está acontecendo nas tarefas. Sem IA: tudo determinístico,
// com variação escolhida por uma "semente" (o dia, por exemplo).

import { dateKey, dueDateToLocalDate } from './calendar.ts'
import { XP_BY_PRIORITY } from './game.ts'
import type { Priority, TaskStatus } from '../types/index.ts'

export interface CompanionTask {
  id: string
  title: string
  status: TaskStatus
  priority: Priority
  dueDate?: string
  dueTime?: string
}

export type CompanionAction =
  | { kind: 'create'; label: string }
  | { kind: 'overdue'; label: string }
  | { kind: 'today'; label: string }
  | { kind: 'openTask'; label: string; taskId: string }
  | { kind: 'focus'; label: string }
  | { kind: 'achievements'; label: string }
  | { kind: 'chests'; label: string }
  | { kind: 'drink'; label: string }

export type CompanionMood = 'idle' | 'celebrate' | 'sleep'

export interface CompanionMessage {
  // Identifica o tipo de fala (para não repetir e para os testes).
  topic: 'greeting' | 'overdue' | 'suggestion' | 'allDone' | 'xp' | 'levelUp' | 'weekly' | 'tip' | 'achievement' | 'streak' | 'chest' | 'water'
  mood: CompanionMood
  text: string
  actions: CompanionAction[]
}

export interface TaskSummary {
  overdue: CompanionTask[]
  today: CompanionTask[]
  // Próxima tarefa sugerida: a de prazo mais próximo (e mais prioritária no empate).
  next: CompanionTask | null
}

const PRIORITY_WEIGHT: Record<Priority, number> = { urgent: 4, high: 3, medium: 2, low: 1 }

function startOfDay(date: Date) {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

export function summarizeTasks(tasks: CompanionTask[], now: Date): TaskSummary {
  const today = startOfDay(now).getTime()
  const pending = tasks.filter((task) => task.status !== 'done')
  const overdue: CompanionTask[] = []
  const todayList: CompanionTask[] = []
  for (const task of pending) {
    if (!task.dueDate) continue
    const day = dueDateToLocalDate(task.dueDate).getTime()
    if (day < today) overdue.push(task)
    else if (day === today) todayList.push(task)
  }
  const upcoming = pending
    .filter((task) => task.dueDate && dueDateToLocalDate(task.dueDate).getTime() >= today)
    .sort((a, b) => {
      const dayDiff = dueDateToLocalDate(a.dueDate!).getTime() - dueDateToLocalDate(b.dueDate!).getTime()
      if (dayDiff !== 0) return dayDiff
      const timeDiff = (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99')
      if (timeDiff !== 0) return timeDiff
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
    })
  const byPriority = (a: CompanionTask, b: CompanionTask) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
  return { overdue: overdue.sort(byPriority), today: todayList, next: upcoming[0] ?? null }
}

function pick<T>(options: T[], seed: number): T {
  return options[Math.abs(seed) % options.length]!
}

// Número estável a partir de um texto (o dia, o tipo de fala…).
export function seedFrom(text: string): number {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return hash
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

function quoted(title: string) {
  return `"${title.length > 48 ? `${title.slice(0, 47)}…` : title}"`
}

function whenLabel(task: CompanionTask, now: Date) {
  if (!task.dueDate) return ''
  const isToday = dateKey(dueDateToLocalDate(task.dueDate)) === dateKey(now)
  const day = isToday ? 'hoje' : dueDateToLocalDate(task.dueDate).toLocaleDateString('pt-BR', { weekday: 'long' })
  return task.dueTime ? `${day}, às ${task.dueTime}` : day
}

// O XP ainda vale até a meia-noite do dia seguinte ao prazo (tolerância
// para marcar depois o que foi feito no dia; mesma regra do banco).
export function xpStillCounts(task: CompanionTask, now: Date): boolean {
  if (!task.dueDate) return false
  const limit = dueDateToLocalDate(task.dueDate)
  limit.setDate(limit.getDate() + 2)
  return now < limit
}

export function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 5) return 'Boa noite'
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

export interface CompanionContext {
  now: Date
  firstName: string
  tasks: CompanionTask[]
  // Sequência de dias como está hoje (0 sem sequência).
  streak?: number
}

export function greetingMessage({ now, firstName, tasks, streak = 0 }: CompanionContext): CompanionMessage {
  const { overdue, today, next } = summarizeTasks(tasks, now)
  const seed = seedFrom(dateKey(now))
  const hello = `${greeting(now)}${firstName ? `, ${firstName}` : ''}.`
  let body: string
  if (today.length === 0 && overdue.length === 0) {
    body = pick(['Nada marcado para hoje. Um bom dia para adiantar algo com calma.', 'O dia está livre. Se quiser, planeje a próxima tarefa comigo.'], seed)
  } else if (today.length === 0) {
    body = `Nada vence hoje, mas ${plural(overdue.length, 'tarefa atrasada espera', 'tarefas atrasadas esperam')} por você.`
  } else {
    body = `Hoje você tem ${plural(today.length, 'tarefa', 'tarefas')}.`
    if (overdue.length > 0) body += ` E ${plural(overdue.length, 'atrasada', 'atrasadas')} também.`
    body += ' ' + pick(['Sem pressa: uma de cada vez.', 'Vamos com calma.', 'Comece pela que parece mais leve.'], seed)
  }
  if (streak >= 2) body += ` Sua sequência está em ${streak} dias.`
  const actions: CompanionAction[] = []
  if (overdue.length > 0) actions.push({ kind: 'overdue', label: 'Ver atrasadas' })
  else if (today.length > 0) actions.push({ kind: 'today', label: 'Ver as de hoje' })
  if (next && overdue.length === 0) actions.push({ kind: 'openTask', label: 'Abrir a próxima', taskId: next.id })
  if (actions.length === 0) actions.push({ kind: 'create', label: 'Criar tarefa' })
  return { topic: 'greeting', mood: 'idle', text: `${hello} ${body}`, actions }
}

export function overdueMessage({ now, tasks }: CompanionContext): CompanionMessage | null {
  const { overdue } = summarizeTasks(tasks, now)
  if (overdue.length === 0) return null
  const first = overdue[0]!
  const text =
    overdue.length === 1
      ? xpStillCounts(first, now)
        ? `${quoted(first.title)} venceu ontem. Se você já fez, marque até a meia-noite de hoje que o XP ainda vale.`
        : `${quoted(first.title)} ficou para trás. Ainda dá tempo de resolver, mas já sem XP. Quer abrir agora?`
      : `Você tem ${plural(overdue.length, 'tarefa atrasada', 'tarefas atrasadas')}. Que tal começar por ${quoted(first.title)}?`
  return {
    topic: 'overdue',
    mood: 'idle',
    text,
    actions: [{ kind: 'openTask', label: 'Abrir tarefa', taskId: first.id }, ...(overdue.length > 1 ? [{ kind: 'overdue', label: 'Ver todas' } as const] : [])],
  }
}

export function suggestionMessage({ now, tasks }: CompanionContext): CompanionMessage {
  const { next } = summarizeTasks(tasks, now)
  if (!next) {
    return {
      topic: 'allDone',
      mood: 'sleep',
      text: pick(['Tudo em dia por aqui. Aproveite para respirar um pouco.', 'Nenhuma tarefa com prazo pela frente. Quer planejar a próxima?'], seedFrom(dateKey(now) + now.getHours())),
      actions: [{ kind: 'create', label: 'Criar tarefa' }],
    }
  }
  return {
    topic: 'suggestion',
    mood: 'idle',
    text: `Uma sugestão: ${quoted(next.title)}, para ${whenLabel(next, now)}. Vale ${XP_BY_PRIORITY[next.priority]} XP se ficar pronta no prazo.`,
    actions: [{ kind: 'openTask', label: 'Abrir tarefa', taskId: next.id }],
  }
}

const TIPS = [
  'Pausas curtas ajudam a manter o foco. Que tal uma sessão de foco agora?',
  'Levantar e alongar um pouco entre uma tarefa e outra faz diferença.',
  'Tarefas grandes ficam mais leves quando viram subtarefas.',
  'Um prazo realista vale mais que um prazo apertado.',
  'Se algo está travado há dias, talvez ele precise ser dividido.',
]

export function tipMessage(seed: number): CompanionMessage {
  const text = pick(TIPS, seed)
  return { topic: 'tip', mood: 'idle', text, actions: text.includes('foco') ? [{ kind: 'focus', label: 'Abrir o foco' }] : [] }
}

export function xpMessage(gained: number, toNext: number, nextLevel: number, seed: number): CompanionMessage {
  const text = pick([`+${gained} XP. Bom trabalho.`, `Mais ${gained} XP. Faltam ${toNext} para o nível ${nextLevel}.`, `Feito! +${gained} XP no bolso.`], seed)
  return { topic: 'xp', mood: 'celebrate', text, actions: [] }
}

export function levelUpMessage(level: number, name: string): CompanionMessage {
  return { topic: 'levelUp', mood: 'celebrate', text: `Nível ${level}! Agora você é ${name}. Fico feliz em ver você crescer.`, actions: [] }
}

export function weeklyMessage(doneThisWeek: number, xpThisWeek: number): CompanionMessage {
  const text =
    doneThisWeek === 0
      ? 'Resumo da semana: ainda nenhuma tarefa concluída. Tudo bem, a próxima semana é uma página nova.'
      : `Resumo da semana: ${plural(doneThisWeek, 'tarefa concluída', 'tarefas concluídas')} e ${xpThisWeek} XP ganhos. Que tal descansar um pouco agora?`
  return { topic: 'weekly', mood: doneThisWeek > 0 ? 'celebrate' : 'idle', text, actions: [] }
}

export function achievementMessage(name: string, description: string): CompanionMessage {
  return { topic: 'achievement', mood: 'celebrate', text: `Conquista nova: ${name}! ${description}`, actions: [{ kind: 'achievements', label: 'Ver conquistas' }] }
}

// Fim do dia e a sequência ainda não contou hoje.
export function streakRiskMessage(days: number, freezesNeeded: number): CompanionMessage {
  const text =
    freezesNeeded > 0
      ? `Sua sequência de ${plural(days, 'dia', 'dias')} está segura por um congelamento. Uma tarefa no prazo hoje mantém tudo em dia.`
      : `Sua sequência de ${plural(days, 'dia', 'dias')} termina hoje se nada for concluído. Uma tarefa no prazo garante mais um dia.`
  return { topic: 'streak', mood: 'idle', text, actions: [{ kind: 'today', label: 'Ver as de hoje' }] }
}

const CHEST_NAMES: Record<string, string> = { common: 'baú comum', rare: 'baú raro', mystic: 'baú místico', legendary: 'baú lendário' }

export function chestMessage(rarity: string): CompanionMessage {
  const name = CHEST_NAMES[rarity] ?? 'baú'
  const text = rarity === 'legendary' ? `Um ${name}! Isso é raríssimo. Guardei aqui comigo.` : `Você ganhou um ${name}. Guardei aqui comigo.`
  return { topic: 'chest', mood: 'celebrate', text, actions: [{ kind: 'chests', label: 'Abrir agora' }] }
}

// Lembrete de água: fora do ritmo do dia (ver behindSchedule em gameWater.ts).
export function waterReminderMessage(cups: number, goal: number, seed: number): CompanionMessage {
  const status = `Você está em ${cups} de ${plural(goal, 'copo', 'copos')}.`
  const text = pick([`Que tal um gole? ${status}`, `Hora de um copo de água. ${status}`, `Um pouco de água agora ajuda a manter o ritmo. ${status}`], seed)
  return { topic: 'water', mood: 'idle', text, actions: [{ kind: 'drink', label: 'Bebi um copo' }] }
}
