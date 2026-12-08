// Conversa livre com o companheiro do modo game: monta o retrato das tarefas
// do usuário e chama o Gemini na personalidade do companheiro. Sem nada de
// Deno aqui, para dar para testar no Node.
//
// Diferente da voz do dia, a conversa manda as tarefas de verdade ao Gemini
// (plano grátis). Por isso só abre para contas com game_profiles.ai_chat, que
// aceitaram isso.

import { personaOf } from '../_shared/personas.ts'
import { parseModelOutput, resolveAction, RESPONSE_SCHEMA, type ActionRefs, type ChatAction } from './actions.ts'

export const CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
export const MAX_MESSAGE = 1000

export interface ChatTask {
  // Código para o companheiro citar a tarefa (T1, T2…). Só as do workspace
  // atual têm: as dos outros ele vê, mas não mexe.
  ref?: string | null
  title: string
  description: string | null
  status: string
  priority: string
  due_date: string | null
  due_time: string | null
  completed_at: string | null
  not_fulfilled: boolean | null
  subtasks: { title?: string; done?: boolean }[] | null
  project: string | null
}

export interface ChatProject {
  ref: string
  name: string
  description: string | null
  status: string
  due_date: string | null
}

export interface ChatTurn {
  role: 'user' | 'companion'
  text: string
}

export interface ChatStatus {
  firstName: string
  localNow: string
  today: string
  level: number
  levelName: string
  xp: number
  coins: number
  streak: number
  avatar: string
}

const PRIORITY: Record<string, string> = { urgent: 'urgente', high: 'alta', medium: 'média', low: 'baixa' }
const STATUS: Record<string, string> = { todo: 'a fazer', in_progress: 'em andamento', done: 'concluída' }

function short(text: string, max: number) {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

function dayLabel(key: string) {
  const [, month, day] = key.split('-')
  return `${day}/${month}`
}

function addDays(key: string, days: number) {
  const date = new Date(`${key}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function line(task: ChatTask) {
  const parts = [`- ${task.ref ? `[${task.ref}] ` : ''}[${PRIORITY[task.priority] ?? task.priority}] ${short(task.title, 90)}`]
  if (task.project) parts.push(`projeto ${short(task.project, 40)}`)
  if (task.due_date) parts.push(`prazo ${dayLabel(task.due_date.slice(0, 10))}${task.due_time ? ` às ${task.due_time.slice(0, 5)}` : ''}`)
  if (task.status !== 'todo' && task.status !== 'done') parts.push(STATUS[task.status] ?? task.status)
  const subtasks = (task.subtasks ?? []).filter((item) => item?.title)
  if (subtasks.length > 0) {
    const open = subtasks.filter((item) => !item.done).map((item) => short(item.title!, 40))
    parts.push(`subtarefas ${subtasks.length - open.length}/${subtasks.length}${open.length > 0 ? ` (faltam: ${open.slice(0, 4).join('; ')})` : ''}`)
  }
  if (task.description) parts.push(`nota: ${short(task.description, 300)}`)
  return parts.join(' · ')
}

// Retrato das tarefas, em grupos, com limite de tamanho.
export function tasksContext(tasks: ChatTask[], today: string): string {
  const pending = tasks.filter((task) => task.status !== 'done')
  const due = (task: ChatTask) => task.due_date?.slice(0, 10) ?? ''
  const byDue = (a: ChatTask, b: ChatTask) => due(a).localeCompare(due(b)) || (a.due_time ?? '99').localeCompare(b.due_time ?? '99')
  const soon = addDays(today, 14)
  const weekAgo = addDays(today, -7)
  const groups: [string, ChatTask[], number][] = [
    ['Atrasadas', pending.filter((task) => due(task) && due(task) < today).sort(byDue), 20],
    ['Para hoje', pending.filter((task) => due(task) === today).sort(byDue), 25],
    ['Próximos 14 dias', pending.filter((task) => due(task) > today && due(task) <= soon).sort(byDue), 25],
    ['Mais para frente', pending.filter((task) => due(task) > soon).sort(byDue), 10],
    ['Sem prazo', pending.filter((task) => !due(task)), 15],
    [
      'Concluídas nos últimos 7 dias',
      tasks.filter((task) => task.status === 'done' && (task.completed_at ?? '').slice(0, 10) >= weekAgo).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')),
      15,
    ],
  ]
  return groups
    .map(([title, list, max]) => {
      if (list.length === 0) return `${title}: nenhuma.`
      const extra = list.length > max ? `\n(e mais ${list.length - max})` : ''
      return `${title} (${list.length}):\n${list.slice(0, max).map(line).join('\n')}${extra}`
    })
    .join('\n\n')
}

export function projectsContext(projects: ChatProject[]): string {
  if (projects.length === 0) return 'Nenhum projeto no workspace atual.'
  return projects
    .slice(0, 60)
    .map((project) => {
      const parts = [`- [${project.ref}] ${short(project.name, 60)}`]
      if (project.status !== 'active') parts.push(project.status === 'completed' ? 'concluído' : 'arquivado')
      if (project.due_date) parts.push(`prazo ${dayLabel(project.due_date.slice(0, 10))}`)
      if (project.description) parts.push(`nota: ${short(project.description, 200)}`)
      return parts.join(' · ')
    })
    .join('\n')
}

export function chatPrompt(status: ChatStatus, tasks: ChatTask[], projects: ChatProject[] = []): string {
  const { name, persona } = personaOf(status.avatar)
  return [
    `Você é ${name}, o companheiro do modo game do TaskEz, um app de tarefas. ${name} é ${persona}`,
    'Converse com o usuário em português do Brasil, sempre na sua personalidade, com tom calmo e gentil, sem culpa nem pressão.',
    'Você vê as tarefas do usuário (abaixo) e pode ajudar a priorizar, planejar o dia, dividir uma tarefa em passos, lembrar prazos, dar ânimo ou só bater papo.',
    '',
    'Ações: você pode criar e editar tarefas e projetos e mandar para a lixeira, só no workspace atual (itens com código, como [T1] e [P1]). Itens sem código são de outros workspaces: só dá para conversar sobre eles.',
    'Responda sempre em JSON: "reply" é a sua fala; "action" é no máximo uma ação (kind "none" quando não há ação). Cite tarefas e projetos pelo código em "target" e "project". Datas em AAAA-MM-DD, contadas a partir de hoje; horário em HH:MM.',
    '- Criar tarefa (create_task): precisa do nome e de saber se vai em algum projeto ("project" com o código) ou fica sem projeto ("project": "none"). Se o pedido não deixar claro um dos dois, pergunte antes e não crie (kind "none"); se o nome de um projeto existente bater com o pedido, use-o. Ponha só o que o usuário disse (descrição, prazo, horário, prioridade, subtarefas). Ao criar, diga em uma frase o que criou e já pergunte se quer adicionar mais alguma coisa (prazo, prioridade, descrição, subtarefas).',
    '- Criar projeto (create_project): precisa do nome ("name"). Ao criar, pergunte se quer adicionar uma descrição ou tarefas nele.',
    '- Editar (edit_task, edit_project) e mandar para a lixeira (delete_task, delete_project): em "reply" explique em uma frase curta o que entendeu e vai mudar, e peça confirmação. O app mostra os botões Confirmar e Cancelar e só aplica depois do toque; nunca diga que já fez. Em edit_task, "subtasks" são subtarefas novas a acrescentar, e "project" muda o projeto da tarefa.',
    '- Antes de complementar uma tarefa, veja o que ela já tem (nota, subtarefas, prazo) para não repetir. Se não tiver certeza de qual item é, pergunte (kind "none").',
    '- Nunca diga que criou, mudou ou apagou algo que não esteja em "action".',
    'Não invente tarefas, prazos, números ou fatos que não estejam nos dados. Se não souber, diga.',
    'Regras do jogo: concluir uma tarefa no prazo dá XP pela prioridade (baixa 10, média 25, alta 50, urgente 100) e chance de baú; dá para marcar até a meia-noite do dia seguinte ao prazo e o XP ainda vale. Baús dão task coins (TC) para a loja.',
    'Respostas curtas: até 4 frases, ou uma lista de até 5 itens começando com "- ". Sem títulos, negrito ou outra formatação. Não marque o gênero do usuário.',
    '',
    `Agora: ${status.localNow}. Usuário: ${status.firstName || 'sem nome'}. Nível ${status.level} (${status.levelName}), ${status.xp} XP, ${status.coins} TC, sequência de ${status.streak} dias.`,
    '',
    'Projetos do workspace atual:',
    projectsContext(projects),
    '',
    'Tarefas do usuário:',
    tasksContext(tasks, status.today),
  ].join('\n')
}

// Chama o Gemini com o histórico e devolve a fala e a ação pedida (já conferida).
export async function companionReply(
  apiKey: string,
  status: ChatStatus,
  tasks: ChatTask[],
  projects: ChatProject[],
  refs: ActionRefs,
  history: ChatTurn[],
  message: string,
): Promise<{ reply: string; action: ChatAction | null }> {
  const contents = [...history, { role: 'user' as const, text: message }].map((turn) => ({
    role: turn.role === 'user' ? 'user' : 'model',
    parts: [{ text: turn.text }],
  }))
  let response: Response | null = null
  for (const model of CHAT_MODELS) {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: chatPrompt(status, tasks, projects) }] },
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 1200, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
      }),
    })
    if (response.ok || (response.status !== 429 && response.status < 500)) break
  }
  if (!response?.ok) throw new Error(`gemini ${response?.status}`)
  const data = await response.json()
  const text: string = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? '').join('') ?? ''
  const output = parseModelOutput(text)
  const reply = output.reply.replace(/\*\*/g, '').trim()
  if (!reply) throw new Error('empty')
  return { reply: reply.slice(0, 2000), action: resolveAction(output.action, refs) }
}
