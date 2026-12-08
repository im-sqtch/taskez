import { v4 as uuid } from 'uuid'
import { useDataStore } from '@/store/dataStore'
import type { Priority, TaskStatus } from '@/types'

// Ação pedida pelo companheiro na conversa (ver supabase/functions/companion-chat/actions.ts).
// Criar vale na hora; editar e mandar para a lixeira esperam o "Confirmar".
export type CompanionChatAction =
  | { kind: 'create_task'; title: string; projectId?: string; description?: string; priority?: Priority; dueDate?: string; dueTime?: string; subtasks?: string[] }
  | { kind: 'create_project'; name: string; description?: string; dueDate?: string }
  | {
      kind: 'edit_task'
      taskId: string
      label: string
      patch: { title?: string; description?: string; priority?: Priority; dueDate?: string; dueTime?: string; status?: TaskStatus; projectId?: string | null }
      addSubtasks?: string[]
    }
  | { kind: 'edit_project'; projectId: string; label: string; patch: { name?: string; description?: string; dueDate?: string } }
  | { kind: 'delete_task'; taskId: string; label: string }
  | { kind: 'delete_project'; projectId: string; label: string }

const PROJECT_COLOR = '#7C5CFF'

export function needsConfirmation(action: CompanionChatAction): boolean {
  return !action.kind.startsWith('create_')
}

// Aplica a ação pelo mesmo caminho dos botões do app (lixeira, notificações,
// XP). Devolve a frase de "feito" ou o motivo de não ter dado.
export function applyCompanionAction(action: CompanionChatAction): { ok: boolean; text: string } {
  const store = useDataStore.getState()
  const missing = { ok: false, text: 'Não achei esse item neste workspace. Ele pode ter sido apagado ou estar em outro workspace.' }

  switch (action.kind) {
    case 'create_task': {
      if (action.projectId && !store.projects.some((p) => p.id === action.projectId)) return missing
      store.addTask({
        title: action.title,
        projectId: action.projectId,
        description: action.description,
        priority: action.priority,
        dueDate: action.dueDate,
        dueTime: action.dueTime,
        subtasks: (action.subtasks ?? []).map((title) => ({ id: uuid(), title, done: false })),
      })
      return { ok: true, text: `Tarefa "${action.title}" criada.` }
    }
    case 'create_project': {
      store.addProject({ name: action.name, description: action.description, dueDate: action.dueDate, color: PROJECT_COLOR, status: 'active', memberIds: [], links: [] })
      return { ok: true, text: `Projeto "${action.name}" criado.` }
    }
    case 'edit_task': {
      const task = store.tasks.find((t) => t.id === action.taskId)
      if (!task) return missing
      const { status, projectId, ...rest } = action.patch
      const patch: Parameters<typeof store.updateTask>[1] = { ...rest }
      if (projectId !== undefined) patch.projectId = projectId ?? undefined
      if (Object.keys(patch).length > 0) store.updateTask(task.id, patch)
      for (const title of action.addSubtasks ?? []) store.addSubtask(task.id, title)
      if (status && status !== task.status) store.setTaskStatus(task.id, status)
      return { ok: true, text: `Pronto, atualizei "${task.title}".` }
    }
    case 'edit_project': {
      const project = store.projects.find((p) => p.id === action.projectId)
      if (!project) return missing
      store.updateProject(project.id, action.patch)
      return { ok: true, text: `Pronto, atualizei o projeto "${project.name}".` }
    }
    case 'delete_task': {
      const task = store.tasks.find((t) => t.id === action.taskId)
      if (!task) return missing
      store.deleteTask(task.id)
      return { ok: true, text: `"${task.title}" foi para a lixeira.` }
    }
    case 'delete_project': {
      const project = store.projects.find((p) => p.id === action.projectId)
      if (!project) return missing
      store.deleteProject(project.id)
      return { ok: true, text: `O projeto "${project.name}" foi para a lixeira.` }
    }
  }
}

// "Sim" ou "não" digitado em resposta a um pedido de confirmação.
export function confirmationAnswer(text: string): 'yes' | 'no' | null {
  const clean = text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.!,]+$/g, '')
  if (/^(sim|s|pode|pode sim|confirmo|confirma|confirmado|ok|okay|isso|isso mesmo|manda|claro|beleza|bora|pode fazer|faz|faca|certo)$/.test(clean)) return 'yes'
  if (/^(nao|n|cancela|cancelar|deixa|deixa pra la|esquece|nao precisa)$/.test(clean)) return 'no'
  return null
}
