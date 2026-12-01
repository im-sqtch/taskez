// Visualizações da aba Tarefas do projeto: filtros e ordenação, como no
// Notion. Funções puras; quem guarda as visualizações é o projeto (dataStore).
import { addDays, dateKey, dueDateKey } from './calendar.ts'
import type { Priority, Project, Task, TaskStatus, TaskView, TaskViewDue, TaskViewSort, TaskViewSortField } from '@/types'

export const STATUS_LABELS: Record<TaskStatus, string> = { todo: 'A fazer', in_progress: 'Em andamento', done: 'Concluída' }
export const PRIORITY_LABELS: Record<Priority, string> = { low: 'Baixa', medium: 'Média', high: 'Alta', urgent: 'Urgente' }
export const DUE_LABELS: Record<TaskViewDue, string> = { any: 'Qualquer', overdue: 'Atrasadas', today: 'Hoje', week: 'Próximos 7 dias', none: 'Sem prazo' }
// Sem "Manual": toda visualização, inclusive a Todas, ordena por um campo.
export const SORT_LABELS: Record<Exclude<TaskViewSortField, 'manual'>, string> = {
  dueDate: 'Prazo',
  priority: 'Prioridade',
  title: 'Título',
  createdAt: 'Criação',
  status: 'Status',
}

const PRIORITY_RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2, urgent: 3 }
const STATUS_RANK: Record<TaskStatus, number> = { todo: 0, in_progress: 1, done: 2 }

export const DEFAULT_TASK_SORT: TaskViewSort = { field: 'dueDate', direction: 'asc' }

// Ordenação manual não existe mais: visualizações antigas com ela usam o padrão.
export function normalizeSort(sort: TaskViewSort | undefined): TaskViewSort {
  return !sort || sort.field === 'manual' ? DEFAULT_TASK_SORT : sort
}

export function newTaskView(id: string, name = 'Nova visualização', sort: TaskViewSort = DEFAULT_TASK_SORT): TaskView {
  return { id, name, filters: { statuses: [], priorities: [], assigneeIds: [], due: 'any' }, sort }
}

// A visualização "Todas": sem filtros, com a ordenação guardada no projeto.
export function allTasksView(project: Pick<Project, 'allTasksSort'>): TaskView {
  return newTaskView('all', 'Todas', normalizeSort(project.allTasksSort))
}

// Quantos filtros estão ligados (para o resumo da aba).
export function activeFilterCount(view: TaskView): number {
  const { statuses, priorities, assigneeIds, due } = view.filters
  return Number(statuses.length > 0) + Number(priorities.length > 0) + Number(assigneeIds.length > 0) + Number(due !== 'any')
}

function matchesDue(task: Task, due: TaskViewDue, todayKey: string, weekEndKey: string): boolean {
  if (due === 'any') return true
  if (!task.dueDate) return due === 'none'
  if (due === 'none') return false
  const key = dueDateKey(task.dueDate)
  if (due === 'today') return key === todayKey
  if (due === 'week') return key >= todayKey && key <= weekEndKey
  // Atrasadas: prazo antes de hoje e ainda não concluídas.
  return key < todayKey && task.status !== 'done'
}

function compare(a: Task, b: Task, field: TaskViewSortField): number {
  switch (field) {
    case 'dueDate': return 0 // tratado à parte: sem prazo fica sempre no fim
    case 'priority': return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    case 'title': return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' })
    case 'createdAt': return a.createdAt.localeCompare(b.createdAt)
    case 'status': return STATUS_RANK[a.status] - STATUS_RANK[b.status]
    default: return a.order - b.order
  }
}

export function applyTaskView(tasks: Task[], view: TaskView, today: Date): Task[] {
  const { statuses, priorities, assigneeIds, due } = view.filters
  const todayKey = dateKey(today)
  const weekEndKey = dateKey(addDays(today, 6))
  const filtered = tasks.filter((task) =>
    (statuses.length === 0 || statuses.includes(task.status))
    && (priorities.length === 0 || priorities.includes(task.priority))
    && (assigneeIds.length === 0 || task.assigneeIds.some((id) => assigneeIds.includes(id)))
    && matchesDue(task, due, todayKey, weekEndKey))
  const sort = normalizeSort(view.sort)
  const sign = sort.direction === 'desc' ? -1 : 1
  return filtered.sort((a, b) => {
    if (sort.field === 'dueDate') {
      if (!a.dueDate || !b.dueDate) return Number(!a.dueDate) - Number(!b.dueDate) || a.order - b.order
      const byDay = `${dueDateKey(a.dueDate)} ${a.dueTime ?? '99:99'}`.localeCompare(`${dueDateKey(b.dueDate)} ${b.dueTime ?? '99:99'}`)
      return sign * byDay || a.order - b.order
    }
    return sign * compare(a, b, sort.field) || a.order - b.order
  })
}
