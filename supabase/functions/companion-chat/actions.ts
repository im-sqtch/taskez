// Ações que o companheiro pode pedir na conversa: criar, editar e mandar para a
// lixeira tarefas e projetos do workspace atual. O Gemini responde em JSON com
// a fala e, no máximo, uma ação que cita os itens por código (T1, P1); aqui o
// código vira o id de verdade e os campos são conferidos. Quem aplica é o app
// (mesmo caminho dos botões: lixeira, notificações, XP). Editar e excluir só
// valem depois do "Confirmar" do usuário. Sem nada de Deno, para testar no Node.

export const ACTION_KINDS = ['none', 'create_task', 'create_project', 'edit_task', 'edit_project', 'delete_task', 'delete_project'] as const
const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
const STATUSES = ['todo', 'in_progress', 'done'] as const

type Priority = (typeof PRIORITIES)[number]
type Status = (typeof STATUSES)[number]

export interface RawAction {
  kind?: unknown
  target?: unknown
  project?: unknown
  title?: unknown
  name?: unknown
  description?: unknown
  priority?: unknown
  due_date?: unknown
  due_time?: unknown
  status?: unknown
  subtasks?: unknown
}

export type ChatAction =
  | { kind: 'create_task'; title: string; projectId?: string; description?: string; priority?: Priority; dueDate?: string; dueTime?: string; subtasks?: string[] }
  | { kind: 'create_project'; name: string; description?: string; dueDate?: string }
  | {
      kind: 'edit_task'
      taskId: string
      label: string
      patch: { title?: string; description?: string; priority?: Priority; dueDate?: string; dueTime?: string; status?: Status; projectId?: string | null }
      addSubtasks?: string[]
    }
  | { kind: 'edit_project'; projectId: string; label: string; patch: { name?: string; description?: string; dueDate?: string } }
  | { kind: 'delete_task'; taskId: string; label: string }
  | { kind: 'delete_project'; projectId: string; label: string }

export interface ActionRefs {
  tasks: Map<string, { id: string; title: string }>
  projects: Map<string, { id: string; name: string }>
}

// Esquema da resposta pedido ao Gemini (subconjunto do OpenAPI que ele aceita).
export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    action: {
      type: 'OBJECT',
      properties: {
        kind: { type: 'STRING', enum: [...ACTION_KINDS] },
        target: { type: 'STRING' },
        project: { type: 'STRING' },
        title: { type: 'STRING' },
        name: { type: 'STRING' },
        description: { type: 'STRING' },
        priority: { type: 'STRING', enum: [...PRIORITIES] },
        due_date: { type: 'STRING' },
        due_time: { type: 'STRING' },
        status: { type: 'STRING', enum: [...STATUSES] },
        subtasks: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['kind'],
    },
  },
  required: ['reply'],
}

const str = (value: unknown, max: number) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined)
const date = (value: unknown) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : undefined)
const time = (value: unknown) => (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim()) ? value.trim() : undefined)
const oneOf = <T extends string>(list: readonly T[], value: unknown) => (list.includes(value as T) ? (value as T) : undefined)
const ref = (value: unknown) => (typeof value === 'string' ? value.trim().replace(/^\[|\]$/g, '').toUpperCase() : '')
const list = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => str(item, 120)).filter((item): item is string => !!item).slice(0, 15) : undefined

function clean<T extends Record<string, unknown>>(object: T): T {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0))) as T
}

// Confere a ação do Gemini e troca os códigos pelos ids. Ação inválida (código
// que não existe, campo obrigatório faltando) vira null: a fala vai sem ação.
export function resolveAction(raw: RawAction | null | undefined, refs: ActionRefs): ChatAction | null {
  if (!raw || typeof raw !== 'object') return null
  const kind = oneOf(ACTION_KINDS, raw.kind)
  if (!kind || kind === 'none') return null

  // "none" no campo projeto = sem projeto.
  const projectRef = ref(raw.project)
  const project = projectRef && projectRef !== 'NONE' ? refs.projects.get(projectRef) : undefined
  if (projectRef && projectRef !== 'NONE' && !project) return null

  if (kind === 'create_task') {
    const title = str(raw.title, 200)
    if (!title) return null
    const dueDate = date(raw.due_date)
    return clean({
      kind,
      title,
      projectId: project?.id,
      description: str(raw.description, 2000),
      priority: oneOf(PRIORITIES, raw.priority),
      dueDate,
      dueTime: dueDate ? time(raw.due_time) : undefined,
      subtasks: list(raw.subtasks),
    })
  }
  if (kind === 'create_project') {
    const name = str(raw.name, 120) ?? str(raw.title, 120)
    if (!name) return null
    return clean({ kind, name, description: str(raw.description, 2000), dueDate: date(raw.due_date) })
  }

  const target = ref(raw.target)
  if (kind === 'edit_task' || kind === 'delete_task') {
    const task = refs.tasks.get(target)
    if (!task) return null
    if (kind === 'delete_task') return { kind, taskId: task.id, label: task.title }
    const patch = clean({
      title: str(raw.title, 200),
      description: str(raw.description, 2000),
      priority: oneOf(PRIORITIES, raw.priority),
      dueDate: date(raw.due_date),
      dueTime: time(raw.due_time),
      status: oneOf(STATUSES, raw.status),
      projectId: projectRef === 'NONE' ? null : project?.id,
    })
    const addSubtasks = list(raw.subtasks)
    if (Object.keys(patch).length === 0 && !addSubtasks?.length) return null
    return clean({ kind, taskId: task.id, label: task.title, patch, addSubtasks })
  }

  const target_project = refs.projects.get(target)
  if (!target_project) return null
  if (kind === 'delete_project') return { kind, projectId: target_project.id, label: target_project.name }
  const patch = clean({ name: str(raw.name, 120), description: str(raw.description, 2000), dueDate: date(raw.due_date) })
  if (Object.keys(patch).length === 0) return null
  return { kind: 'edit_project', projectId: target_project.id, label: target_project.name, patch }
}

// Lê a resposta em JSON do Gemini. Se vier texto solto, usa como fala.
export function parseModelOutput(text: string): { reply: string; action: RawAction | null } {
  const trimmed = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  try {
    const data = JSON.parse(trimmed) as { reply?: unknown; action?: RawAction }
    const reply = typeof data.reply === 'string' ? data.reply : ''
    return { reply, action: data.action && typeof data.action === 'object' ? data.action : null }
  } catch {
    return { reply: trimmed, action: null }
  }
}
