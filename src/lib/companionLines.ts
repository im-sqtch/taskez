// Falas do companheiro do modo game: tom calmo, frases curtas, sempre a
// partir do que está acontecendo nas tarefas. Cada fala sai de um modelo com
// marcadores ({tarefa}, {xp}…) preenchidos aqui, e a variação é escolhida por
// uma "semente" (o dia, por exemplo). A "voz do dia" (setCompanionVoice) troca
// os modelos padrão por variações escritas pela IA na voz do companheiro: a IA
// só vê os modelos, nunca os títulos das tarefas nem outros dados do usuário.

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
  topic: 'greeting' | 'overdue' | 'suggestion' | 'allDone' | 'xp' | 'levelUp' | 'weekly' | 'tip' | 'achievement' | 'streak' | 'chest' | 'water' | 'call'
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

function pick<T>(options: readonly T[], seed: number): T {
  return options[Math.abs(seed) % options.length]!
}

// Modelos padrão de cada fala. Os marcadores que aparecem em todas as opções
// de uma chave são obrigatórios nas variações da IA (ver voiceSlots).
export const VOICE_TEMPLATES = {
  greeting_free: ['Nada marcado para hoje. Um bom dia para adiantar algo com calma.', 'O dia está livre. Se quiser, planeje a próxima tarefa comigo.'],
  greeting_overdue_only: ['Nada vence hoje, mas {atrasadas} {esperam} por você.'],
  greeting_today: ['Hoje você tem {hoje}.'],
  greeting_today_overdue: ['Hoje você tem {hoje}. E {atrasadas} também.'],
  greeting_calm: ['Sem pressa: uma de cada vez.', 'Vamos com calma.', 'Comece pela que parece mais leve.'],
  greeting_streak: ['Sua sequência está em {dias}.'],
  overdue_one_xp: ['{tarefa} venceu ontem. Se você já fez, marque até a meia-noite de hoje que o XP ainda vale.'],
  overdue_one_late: ['{tarefa} ficou para trás. Ainda dá tempo de resolver, mas já sem XP. Quer abrir agora?'],
  overdue_many: ['Você tem {atrasadas}. Que tal começar por {tarefa}?'],
  all_done: ['Tudo em dia por aqui. Aproveite para respirar um pouco.', 'Nenhuma tarefa com prazo pela frente. Quer planejar a próxima?'],
  suggestion: ['Uma sugestão: {tarefa}, para {quando}. Vale {xp} XP se ficar pronta no prazo.'],
  tip_focus: ['Pausas curtas ajudam a manter o foco. Que tal uma sessão de foco agora?'],
  tip_stretch: ['Levantar e alongar um pouco entre uma tarefa e outra faz diferença.'],
  tip_subtasks: ['Tarefas grandes ficam mais leves quando viram subtarefas.'],
  tip_deadline: ['Um prazo realista vale mais que um prazo apertado.'],
  tip_stuck: ['Se algo está travado há dias, talvez ele precise ser dividido.'],
  xp: ['+{xp} XP. Bom trabalho.', 'Mais {xp} XP. Faltam {faltam} para o nível {nivel}.', 'Feito! +{xp} XP no bolso.'],
  level_up: ['Nível {nivel}! Agora você é {titulo}. Fico feliz em ver você crescer.'],
  weekly_none: ['Resumo da semana: ainda nenhuma tarefa concluída. Tudo bem, a próxima semana é uma página nova.'],
  weekly: ['Resumo da semana: {concluidas} e {xp} XP ganhos. Que tal descansar um pouco agora?'],
  achievement: ['Conquista nova: {nome}! {descricao}'],
  streak_safe: ['Sua sequência de {dias} está segura por um congelamento. Uma tarefa no prazo hoje mantém tudo em dia.'],
  streak_risk: ['Sua sequência de {dias} termina hoje se nada for concluído. Uma tarefa no prazo garante mais um dia.'],
  chest: ['Você ganhou um {bau}. Guardei aqui comigo.'],
  chest_legendary: ['Um baú lendário! Isso é raríssimo. Guardei aqui comigo.'],
  water: ['Que tal um gole? Você está em {copos}.', 'Hora de um copo de água. Você está em {copos}.', 'Um pouco de água agora ajuda a manter o ritmo. Você está em {copos}.'],
} as const

export type VoiceKey = keyof typeof VOICE_TEMPLATES
export type VoicePack = Partial<Record<VoiceKey, string[]>>

const SLOT = /\{(\w+)\}/g
// Marcadores que já trazem a palavra: "{dias} dias" sairia "3 dias dias".
const DOUBLED = /\{(dias|hoje|atrasadas|concluidas|copos)\}\s+(dias?|tarefas?|atrasadas?|conclu[ií]das?|copos?)\b/i

function slotsOf(text: string): string[] {
  return [...text.matchAll(SLOT)].map((match) => match[1]!)
}

// Marcadores permitidos (os de qualquer opção) e obrigatórios (os de todas).
export function voiceSlots(key: VoiceKey): { allowed: string[]; required: string[] } {
  const lists = VOICE_TEMPLATES[key].map(slotsOf)
  const allowed = [...new Set(lists.flat())]
  return { allowed, required: allowed.filter((slot) => lists.every((list) => list.includes(slot))) }
}

// Uma variação vale se é curta, de uma linha e usa só os marcadores certos.
export function validVoiceLine(key: VoiceKey, text: unknown): text is string {
  if (typeof text !== 'string' || text.length === 0 || text.length > 200 || /[\n\r]/.test(text)) return false
  const { allowed, required } = voiceSlots(key)
  const used = slotsOf(text)
  if (text.replace(SLOT, '').includes('{') || text.replace(SLOT, '').includes('}') || DOUBLED.test(text)) return false
  return used.every((slot) => allowed.includes(slot)) && required.every((slot) => used.includes(slot))
}

// Filtra o que veio da IA: chaves conhecidas e variações válidas.
export function cleanVoicePack(value: unknown): VoicePack {
  const pack: VoicePack = {}
  if (!value || typeof value !== 'object') return pack
  for (const key of Object.keys(VOICE_TEMPLATES) as VoiceKey[]) {
    const lines = (value as Record<string, unknown>)[key]
    if (!Array.isArray(lines)) continue
    const valid = lines.filter((line) => validVoiceLine(key, line)).slice(0, 5)
    if (valid.length > 0) pack[key] = valid
  }
  return pack
}

let voice: VoicePack | null = null

// Voz do dia, escrita pela IA (null volta aos modelos padrão).
export function setCompanionVoice(pack: VoicePack | null) {
  voice = pack
}

function say(key: VoiceKey, slots: Record<string, string | number> = {}, seed = 0): string {
  const options = voice?.[key]?.length ? voice[key]! : VOICE_TEMPLATES[key]
  return pick(options, seed).replace(SLOT, (match, name: string) => (name in slots ? String(slots[name]) : match))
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
    body = say('greeting_free', {}, seed)
  } else if (today.length === 0) {
    body = say('greeting_overdue_only', { atrasadas: plural(overdue.length, 'tarefa atrasada', 'tarefas atrasadas'), esperam: overdue.length === 1 ? 'espera' : 'esperam' }, seed)
  } else {
    const hoje = plural(today.length, 'tarefa', 'tarefas')
    body = overdue.length > 0 ? say('greeting_today_overdue', { hoje, atrasadas: plural(overdue.length, 'atrasada', 'atrasadas') }, seed) : say('greeting_today', { hoje }, seed)
    body += ' ' + say('greeting_calm', {}, seed)
  }
  if (streak >= 2) body += ' ' + say('greeting_streak', { dias: plural(streak, 'dia', 'dias') }, seed)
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
  const tarefa = quoted(first.title)
  const seed = seedFrom(dateKey(now) + now.getHours())
  const text =
    overdue.length === 1
      ? say(xpStillCounts(first, now) ? 'overdue_one_xp' : 'overdue_one_late', { tarefa }, seed)
      : say('overdue_many', { atrasadas: plural(overdue.length, 'tarefa atrasada', 'tarefas atrasadas'), tarefa }, seed)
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
      text: say('all_done', {}, seedFrom(dateKey(now) + now.getHours())),
      actions: [{ kind: 'create', label: 'Criar tarefa' }],
    }
  }
  return {
    topic: 'suggestion',
    mood: 'idle',
    text: say('suggestion', { tarefa: quoted(next.title), quando: whenLabel(next, now), xp: XP_BY_PRIORITY[next.priority] }, seedFrom(dateKey(now) + now.getHours())),
    actions: [{ kind: 'openTask', label: 'Abrir tarefa', taskId: next.id }],
  }
}

const TIPS = ['tip_focus', 'tip_stretch', 'tip_subtasks', 'tip_deadline', 'tip_stuck'] as const

export function tipMessage(seed: number): CompanionMessage {
  const key = pick(TIPS, seed)
  return { topic: 'tip', mood: 'idle', text: say(key, {}, seed), actions: key === 'tip_focus' ? [{ kind: 'focus', label: 'Abrir o foco' }] : [] }
}

export function xpMessage(gained: number, toNext: number, nextLevel: number, seed: number): CompanionMessage {
  const text = say('xp', { xp: gained, faltam: toNext, nivel: nextLevel }, seed)
  return { topic: 'xp', mood: 'celebrate', text, actions: [] }
}

export function levelUpMessage(level: number, name: string): CompanionMessage {
  return { topic: 'levelUp', mood: 'celebrate', text: say('level_up', { nivel: level, titulo: name }), actions: [] }
}

export function weeklyMessage(doneThisWeek: number, xpThisWeek: number): CompanionMessage {
  const text = doneThisWeek === 0 ? say('weekly_none') : say('weekly', { concluidas: plural(doneThisWeek, 'tarefa concluída', 'tarefas concluídas'), xp: xpThisWeek })
  return { topic: 'weekly', mood: doneThisWeek > 0 ? 'celebrate' : 'idle', text, actions: [] }
}

export function achievementMessage(name: string, description: string): CompanionMessage {
  return { topic: 'achievement', mood: 'celebrate', text: say('achievement', { nome: name, descricao: description }), actions: [{ kind: 'achievements', label: 'Ver conquistas' }] }
}

// Fim do dia e a sequência ainda não contou hoje.
export function streakRiskMessage(days: number, freezesNeeded: number): CompanionMessage {
  const text = say(freezesNeeded > 0 ? 'streak_safe' : 'streak_risk', { dias: plural(days, 'dia', 'dias') })
  return { topic: 'streak', mood: 'idle', text, actions: [{ kind: 'today', label: 'Ver as de hoje' }] }
}

const CHEST_NAMES: Record<string, string> = { common: 'baú comum', rare: 'baú raro', mystic: 'baú místico', legendary: 'baú lendário' }

export function chestMessage(rarity: string): CompanionMessage {
  const name = CHEST_NAMES[rarity] ?? 'baú'
  const text = rarity === 'legendary' ? say('chest_legendary') : say('chest', { bau: name })
  return { topic: 'chest', mood: 'celebrate', text, actions: [{ kind: 'chests', label: 'Abrir agora' }] }
}

// Lembrete de água: fora do ritmo do dia (ver behindSchedule em gameWater.ts).
export function waterReminderMessage(cups: number, goal: number, seed: number): CompanionMessage {
  const text = say('water', { copos: `${cups} de ${plural(goal, 'copo', 'copos')}` }, seed)
  return { topic: 'water', mood: 'idle', text, actions: [{ kind: 'drink', label: 'Bebi um copo' }] }
}

// Chamado pela cabeça no card: entra para conversar.
export function callMessage(firstName: string, canChat: boolean): CompanionMessage {
  const hello = `Oi${firstName ? `, ${firstName}` : ''}!`
  return { topic: 'call', mood: 'idle', text: canChat ? `${hello} Quer conversar? Pode falar.` : `${hello} Estou por aqui.`, actions: [] }
}
