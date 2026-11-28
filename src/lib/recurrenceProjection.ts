// Projeção das próximas ocorrências de tarefas recorrentes, só para exibição
// (calendário). A geração de verdade continua em dataStore: cada ciclo vira
// uma tarefa real no dia em que "aparece". Aqui calculamos, sem gravar nada,
// em que dias os próximos ciclos vão cair, usando a mesma regra (nextMatch) e o
// mesmo deslocamento de prazo (offsetDays) da geração.
import { addDays, dateKey, dueDateToLocalDate, keyToDate, keyToDueDate } from './calendar.ts'
import { fieldsFromTemplate, isSkipped, nextMatch, offsetDays, taskCycleAnchor } from './recurrence.ts'
import type { Project, RecurrenceRule, Task } from '@/types'

export const PROJECTION_DAYS = 60

export interface OccurrenceInfo {
  // Tarefa real de onde a ocorrência vem.
  occurrenceOf: string
  // Dia em que o ciclo nasceria ("YYYY-MM-DD") — usado para pular a ocorrência.
  occurrenceKey: string
  // Dona da regra: a própria tarefa ou o projeto recorrente.
  occurrenceSource: { kind: 'task' | 'project'; id: string }
}

export type ProjectedTask = Task & OccurrenceInfo

const MAX_ITERATIONS = 400

function localMidnight(createdAt: string) {
  return keyToDate(dateKey(new Date(createdAt)))
}

// Datas de "aparição" dos próximos ciclos depois de `anchor`, até `limit`.
function appearances(rule: RecurrenceRule, anchor: Date, limit: Date): Date[] {
  const result: Date[] = []
  const end = rule.endDate ? dueDateToLocalDate(rule.endDate) : null
  let current = anchor
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    current = nextMatch(rule, current)
    if (current > limit || (end && current > end)) break
    result.push(current)
  }
  return result
}

function occurrence(task: Task, due: Date, cycleKey: string, source: OccurrenceInfo['occurrenceSource'], start?: Date): ProjectedTask {
  const template = source.kind === 'task' ? task.recurrence?.template : undefined
  return {
    ...task,
    ...(template ? fieldsFromTemplate(template, () => crypto.randomUUID()) : {}),
    id: `occ:${task.id}:${cycleKey}`,
    occurrenceOf: task.id,
    occurrenceKey: cycleKey,
    occurrenceSource: source,
    dueDate: keyToDueDate(dateKey(due)),
    startDate: start ? keyToDueDate(dateKey(start)) : undefined,
    status: 'todo',
    notFulfilled: false,
    completedAt: undefined,
    comments: [],
    subtasks: (template ? template.subtaskTitles.map((title, index) => ({ id: `s${index}`, title, done: false })) : task.subtasks.map((subtask) => ({ ...subtask, done: false }))),
  }
}

export function projectRecurringTasks(tasks: Task[], projects: Project[], today: Date, days = PROJECTION_DAYS): ProjectedTask[] {
  const start = keyToDate(dateKey(today))
  const horizon = addDays(start, days)
  const result: ProjectedTask[] = []
  const inWindow = (date: Date) => date >= start && date <= horizon
  // Mesma regra da geração: tarefas com cadência própria não são copiadas
  // junto com o ciclo do projeto.
  const independentSeries = new Set(tasks.filter((task) => task.recurrence).map((task) => task.seriesId ?? task.id))

  for (const task of tasks) {
    if (!task.recurrence || !task.dueDate) continue
    try {
      const { anchor, ruleOnDue, dueOffset: offset, startOffset } = taskCycleAnchor(task)
      if (offset === undefined) continue
      // Com a regra no prazo, as datas da regra são os prazos; o ciclo nasce
      // `offset` dias antes. Sem isso, as datas da regra são os nascimentos.
      const limit = ruleOnDue ? horizon : addDays(horizon, Math.max(0, -offset))
      for (const match of appearances(task.recurrence, anchor, limit)) {
        const appearance = ruleOnDue ? addDays(match, -offset) : match
        // Ciclos que já "apareceram" são gerados de verdade pela store.
        if (appearance <= start || isSkipped(task.recurrence, appearance)) continue
        const due = addDays(appearance, offset)
        if (inWindow(due)) result.push(occurrence(task, due, dateKey(appearance), { kind: 'task', id: task.id }, startOffset !== undefined ? addDays(appearance, startOffset) : undefined))
      }
    } catch (error) {
      console.error(`Falha ao projetar recorrência da tarefa ${task.id}:`, error)
    }
  }

  for (const project of projects) {
    if (!project.recurrence) continue
    const projectTasks = tasks.filter((task) => task.projectId === project.id && task.dueDate && !independentSeries.has(task.seriesId ?? task.id))
    if (projectTasks.length === 0) continue
    try {
      const offsets = projectTasks.map((task) => offsetDays(task.dueDate!, project.createdAt))
      const lookBack = Math.max(0, -Math.min(...offsets))
      for (const appearance of appearances(project.recurrence, localMidnight(project.createdAt), addDays(horizon, lookBack))) {
        if (appearance <= start || isSkipped(project.recurrence, appearance)) continue
        projectTasks.forEach((task, index) => {
          const due = addDays(appearance, offsets[index]!)
          if (inWindow(due)) result.push(occurrence(task, due, dateKey(appearance), { kind: 'project', id: project.id }))
        })
      }
    } catch (error) {
      console.error(`Falha ao projetar recorrência do projeto ${project.id}:`, error)
    }
  }

  return result
}
