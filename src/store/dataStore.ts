import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuid } from 'uuid'
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { fireAndForget, setFireAndForgetErrorHandler, setWriteQueueUser, supabase } from '@/lib/supabase'
import { describeWriteError } from '@/lib/writeQueue'
import { publishTaskComment, subscribeTaskComments } from '@/lib/taskCommentChannel'
import { getDashboardViewport, useDashboardViewport, type DashboardViewport } from '@/lib/dashboardViewport'
import { useAuthStore } from '@/store/authStore'
import { WIDGET_CATALOG, WIDGET_TYPES } from '@/lib/widgetCatalog'
import { NOTIFICATION_EVENTS, type NotificationEvent } from '@/lib/notificationCatalog'
import { isNotificationEventEnabled } from '@/store/notificationPrefsStore'
import { applyOffset, dueOccurrence, fieldsFromTemplate, isSkipped, offsetDays, ruleForNextCycle, taskCycleAnchor, dueTaskCycle } from '@/lib/recurrence'
import { tablesForNextCycle } from '@/lib/taskTables'
import { dateKey, keyToDate } from '@/lib/calendar'
import { completionState } from '@/lib/utils'
import type {
  ChatMessage,
  MessageReaction,
  DashboardLayout,
  DashboardWidget,
  Notification,
  Priority,
  Project,
  ProjectFile,
  RecurrenceRule,
  Subtask,
  Task,
  TaskStatus,
  CompletionState,
  TaskTable,
  TaskView,
  TaskViewSort,
  TeamMember,
  WidgetSize,
  Workspace,
} from '@/types'

const now = () => new Date().toISOString()

// Escritas desta sessão em `tasks` (updated_at em ms, da mais antiga para a
// mais nova). Duas edições seguidas (ex.: duas células de tabela) geram dois
// ecos do tempo real; se o da primeira chega depois da segunda edição local,
// ele traria o valor antigo de volta e a tela "piscaria". Ecos de escritas
// próprias que já foram superadas são ignorados.
const ownTaskWrites = new Map<string, number[]>()

function stampTaskWrite(taskId: string): string {
  const stamp = now()
  const list = ownTaskWrites.get(taskId) ?? []
  list.push(Date.parse(stamp))
  ownTaskWrites.set(taskId, list.slice(-50))
  return stamp
}

function isStaleOwnEcho(taskId: string, updatedAt: string | null | undefined): boolean {
  const list = ownTaskWrites.get(taskId)
  if (!list || !updatedAt) return false
  const stamp = Date.parse(updatedAt)
  const latest = list[list.length - 1]
  if (stamp === latest) {
    ownTaskWrites.delete(taskId)
    return false
  }
  return list.includes(stamp)
}

// Notificações sem workspace são de conta (ex.: contato aceitou convite) e
// por isso aparecem/são afetadas independentemente de qual workspace está
// ativa — usado por "marcar tudo como lido" e "excluir todas" pra bater
// exatamente com o que useCurrentWorkspaceNotifications mostra na tela.
function isNotificationInWorkspaceScope(n: Notification, workspaceId: string): boolean {
  return !n.workspaceId || n.workspaceId === workspaceId
}

const NOTIFICATION_RETENTION_DAYS = 15

function isNotificationStale(n: Notification): boolean {
  return Date.now() - new Date(n.createdAt).getTime() > NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 * 1000
}

// Com 2+ subtarefas, o status da tarefa reflete o progresso delas: nenhuma
// concluída ainda é "a fazer"; havendo alguma concluída — mesmo que sejam
// todas — a tarefa em si só é "concluída" quando marcada manualmente, então
// enquanto isso não acontece ela fica "em progresso".
function deriveStatusFromSubtasks(current: TaskStatus, subtasks: Subtask[]): TaskStatus {
  if (current === 'done') return current
  if (subtasks.length < 2) return current
  const doneCount = subtasks.filter((s) => s.done).length
  if (doneCount === 0) return 'todo'
  return 'in_progress'
}

// ============================================================
// Mapeamento linha do Postgres (snake_case) <-> tipos do app (camelCase)
// ============================================================

interface WorkspaceRow {
  id: string
  name: string
  color: string
  default_assignee_id: string | null
  created_by: string
  created_at: string
}

interface TeamMemberRow {
  id: string
  workspace_id: string
  name: string
  role: string
  avatar_color: string
  avatar_url: string | null
  status: TeamMember['status']
  workload: number
  linked_user_id: string | null
  created_at: string
}

interface ProjectRow {
  id: string
  workspace_id: string
  name: string
  description: string | null
  color: string
  icon: string | null
  status: Project['status']
  due_date: string | null
  member_ids: string[]
  links: string[]
  created_at: string
  order: number
  completion_ack: boolean
  recurrence: RecurrenceRule | null
  series_id: string | null
  task_views: TaskView[] | null
  all_tasks_sort: TaskViewSort | null
  deleted_at: string | null
  deleted_by: string | null
}

interface TaskRow {
  id: string
  workspace_id: string
  project_id: string | null
  title: string
  description: string | null
  status: TaskStatus
  not_fulfilled: boolean
  priority: Priority
  start_date: string | null
  due_date: string | null
  due_time: string | null
  duration_minutes: number | null
  reminder_minutes: number | null
  assignee_ids: string[]
  subtasks: Subtask[]
  tables: TaskTable[]
  comments: Task['comments']
  links: string[]
  created_at: string
  updated_at: string
  completed_at: string | null
  order: number
  recurrence: RecurrenceRule | null
  series_id: string | null
  deleted_at: string | null
  deleted_by: string | null
}

interface DashboardLayoutRow {
  user_id: string
  workspace_id: string
  viewport: DashboardViewport
  widgets: DashboardWidget[]
  updated_at: string
}

function mapWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    defaultAssigneeId: row.default_assignee_id ?? undefined,
    createdAt: row.created_at,
  }
}

function mapTeamMember(row: TeamMemberRow, currentUserId: string | null): TeamMember {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    role: row.role,
    avatarColor: row.avatar_color,
    avatarUrl: row.avatar_url ?? undefined,
    status: row.status,
    workload: row.workload,
    linkedUserId: row.linked_user_id ?? undefined,
    isSelf: row.linked_user_id !== null && row.linked_user_id === currentUserId,
  }
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    description: row.description ?? undefined,
    color: row.color,
    icon: row.icon ?? undefined,
    status: row.status,
    dueDate: row.due_date ?? undefined,
    memberIds: row.member_ids ?? [],
    links: row.links ?? [],
    createdAt: row.created_at,
    order: row.order,
    completionAck: row.completion_ack,
    recurrence: row.recurrence ?? undefined,
    seriesId: row.series_id ?? undefined,
    taskViews: row.task_views ?? [],
    allTasksSort: row.all_tasks_sort ?? undefined,
    deletedAt: row.deleted_at ?? undefined,
    deletedBy: row.deleted_by ?? undefined,
  }
}

interface ChatMessageRow {
  id: string
  workspace_id: string
  project_id: string
  author_id: string | null
  text: string
  created_at: string
}

interface MessageReactionRow {
  id: string
  workspace_id: string
  chat_message_id: string | null
  task_id: string | null
  comment_id: string | null
  user_id: string
  emoji: string
  created_at: string
}

interface NotificationRow {
  id: string
  user_id: string
  workspace_id: string | null
  type: Notification['type']
  title: string
  body: string
  read: boolean
  created_at: string
  entity_type: Notification['entityType'] | null
  entity_id: string | null
}

interface ProjectFileRow {
  id: string
  workspace_id: string
  project_ids: string[]
  task_ids: string[]
  name: string
  size: number
  type: string
  storage_path: string
  uploaded_by: string | null
  created_at: string
  deleted_at: string | null
  deleted_by: string | null
}

function mapChatMessage(row: ChatMessageRow): ChatMessage {
  return { id: row.id, projectId: row.project_id, authorId: row.author_id, text: row.text, createdAt: row.created_at }
}

function mapMessageReaction(row: MessageReactionRow): MessageReaction {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    chatMessageId: row.chat_message_id ?? undefined,
    taskId: row.task_id ?? undefined,
    commentId: row.comment_id ?? undefined,
    userId: row.user_id,
    emoji: row.emoji,
    createdAt: row.created_at,
  }
}

function mapNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    workspaceId: row.workspace_id ?? undefined,
    type: row.type,
    title: row.title,
    body: row.body,
    read: row.read,
    createdAt: row.created_at,
    entityType: row.entity_type ?? undefined,
    entityId: row.entity_id ?? undefined,
  }
}

function mapProjectFile(row: ProjectFileRow): ProjectFile {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectIds: row.project_ids ?? [],
    taskIds: row.task_ids ?? [],
    name: row.name,
    size: row.size,
    type: row.type,
    storagePath: row.storage_path,
    uploadedBy: row.uploaded_by ?? undefined,
    createdAt: row.created_at,
    deletedAt: row.deleted_at ?? undefined,
    deletedBy: row.deleted_by ?? undefined,
  }
}

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    description: row.description ?? undefined,
    status: row.status,
    notFulfilled: row.not_fulfilled,
    priority: row.priority,
    projectId: row.project_id ?? undefined,
    startDate: row.start_date ?? undefined,
    dueDate: row.due_date ?? undefined,
    dueTime: row.due_time ?? undefined,
    durationMinutes: row.duration_minutes ?? undefined,
    reminderMinutes: row.reminder_minutes ?? undefined,
    assigneeIds: row.assignee_ids ?? [],
    subtasks: row.subtasks ?? [],
    tables: row.tables ?? [],
    comments: row.comments ?? [],
    links: row.links ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at ?? undefined,
    order: row.order,
    recurrence: row.recurrence ?? undefined,
    seriesId: row.series_id ?? undefined,
    deletedAt: row.deleted_at ?? undefined,
    deletedBy: row.deleted_by ?? undefined,
  }
}

function projectPatchToRow(patch: Partial<Project>): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  if (patch.name !== undefined) row.name = patch.name
  if (patch.description !== undefined) row.description = patch.description ?? null
  if (patch.color !== undefined) row.color = patch.color
  if (patch.icon !== undefined) row.icon = patch.icon ?? null
  if (patch.status !== undefined) row.status = patch.status
  if (patch.dueDate !== undefined) row.due_date = patch.dueDate ?? null
  if (patch.memberIds !== undefined) row.member_ids = patch.memberIds
  if (patch.links !== undefined) row.links = patch.links
  if (patch.order !== undefined) row.order = patch.order
  if (patch.completionAck !== undefined) row.completion_ack = patch.completionAck
  // Diferente dos campos acima: os forms sempre mandam `recurrence` no
  // objeto, mesmo quando "não repete" (valor `undefined`) — checar por chave
  // presente (em vez de `!== undefined`) é o que permite gravar esse `null`
  // de verdade em vez de silenciosamente não tocar na coluna.
  if ('recurrence' in patch) row.recurrence = patch.recurrence ?? null
  if ('seriesId' in patch) row.series_id = patch.seriesId ?? null
  if (patch.taskViews !== undefined) row.task_views = patch.taskViews
  return row
}

function taskPatchToRow(patch: Partial<Task>): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  if (patch.title !== undefined) row.title = patch.title
  if (patch.description !== undefined) row.description = patch.description ?? null
  if (patch.status !== undefined) row.status = patch.status
  if (patch.notFulfilled !== undefined) row.not_fulfilled = patch.notFulfilled
  if (patch.priority !== undefined) row.priority = patch.priority
  if (patch.projectId !== undefined) row.project_id = patch.projectId ?? null
  if (patch.dueDate !== undefined) row.due_date = patch.dueDate ?? null
  if ('startDate' in patch) row.start_date = patch.startDate ?? null
  // Como `recurrence`: o formulário manda a chave com `undefined` para limpar.
  if ('dueTime' in patch) row.due_time = patch.dueTime ?? null
  if ('durationMinutes' in patch) row.duration_minutes = patch.durationMinutes ?? null
  if ('reminderMinutes' in patch) row.reminder_minutes = patch.reminderMinutes ?? null
  if (patch.assigneeIds !== undefined) row.assignee_ids = patch.assigneeIds
  if (patch.subtasks !== undefined) row.subtasks = patch.subtasks
  if (patch.tables !== undefined) row.tables = patch.tables ?? []
  if (patch.comments !== undefined) row.comments = patch.comments
  if (patch.links !== undefined) row.links = patch.links
  if (patch.completedAt !== undefined) row.completed_at = patch.completedAt ?? null
  if (patch.order !== undefined) row.order = patch.order
  if ('recurrence' in patch) row.recurrence = patch.recurrence ?? null
  if ('seriesId' in patch) row.series_id = patch.seriesId ?? null
  return row
}

function getSelfMember(team: TeamMember[]): TeamMember | undefined {
  return team.find((m) => m.isSelf)
}

// Gera o próximo ciclo de cada projeto/tarefa recorrente vencido. Roda dentro
// de `seedIfEmpty` (ao carregar o workspace) e também via `checkDueRecurrences`
// (chamada quando a aba volta a ficar visível, ver AppShell) — não há job em
// segundo plano de verdade, então é isso que garante a checagem mesmo com o
// app deixado aberto passando da meia-noite. Idempotente: um projeto/tarefa só
// "dispara" enquanto seu `recurrence` estiver preenchido; ao gerar o sucessor,
// o registro antigo tem `recurrence` zerado e sai da lista de vencidos nas
// próximas checagens.
async function generateDueRecurrences(userId: string) {
  const state = useDataStore.getState()
  const today = new Date()
  const nextOrderByWorkspace = new Map<string, number>()
  const orderFor = (workspaceId: string) => {
    if (!nextOrderByWorkspace.has(workspaceId)) {
      nextOrderByWorkspace.set(workspaceId, Math.max(-1, ...state.projects.filter((p) => p.workspaceId === workspaceId).map((p) => p.order)) + 1)
    }
    const order = nextOrderByWorkspace.get(workspaceId)!
    nextOrderByWorkspace.set(workspaceId, order + 1)
    return order
  }

  const newProjects: Project[] = []
  const newTasks: Task[] = []
  const closedProjectIds = new Set<string>()
  const closedTaskIds = new Set<string>()
  const notifications: Notification[] = []
  // Séries com cadência própria ficam no mesmo projeto. Não copiar também
  // seu histórico ao repetir o projeto, para não duplicar essas tarefas.
  const independentTaskSeries = new Set(state.tasks.filter((t) => t.recurrence).map((t) => t.seriesId ?? t.id))

  // Âncora normalizada para meia-noite local do dia de criação (não a hora
  // exata) — senão um item criado às 22h14 só "vence" a partir das 22h14 do
  // dia seguinte em vez de à meia-noite, fazendo o novo ciclo aparecer ou não
  // dependendo puramente da hora em que o app é reaberto.
  const localMidnightAnchor = (createdAt: string) => keyToDate(dateKey(new Date(createdAt)))

  for (const project of state.projects) {
    if (!project.recurrence) continue
    try {
      const appearance = dueOccurrence(project.recurrence, localMidnightAnchor(project.createdAt), today)
      if (!appearance) continue
      // Ocorrência pulada pelo usuário: não nasce ciclo novo.
      if (isSkipped(project.recurrence, appearance)) continue
      // `createdAt` do novo ciclo é a própria data de aparição (não `now()`) —
      // é o que mantém o deslocamento em dias de cada prazo exato e faz o
      // índice único (series_id, created_at) deduplicar gerações concorrentes.
      // `appearance` já é meia-noite local daquele dia (não usar `applyOffset`
      // aqui: esse helper serve para `dueDate`, que é lido de volta via
      // `dueDateToLocalDate`; `createdAt` é lido de volta com `new Date(iso)`
      // comum, então precisa ser um instante real, não meia-noite UTC).
      const cycleCreatedAt = appearance.toISOString()
      const newProjectId = uuid()
      const newProject: Project = {
        ...project,
        id: newProjectId,
        createdAt: cycleCreatedAt,
        dueDate: project.dueDate ? applyOffset(appearance, offsetDays(project.dueDate, project.createdAt)) : undefined,
        status: 'active',
        completionAck: false,
        order: orderFor(project.workspaceId),
        seriesId: project.seriesId ?? project.id,
        recurrence: ruleForNextCycle(project.recurrence, appearance),
      }
      newProjects.push(newProject)
      closedProjectIds.add(project.id)
      const notification = makeNotification(
        userId,
        project.workspaceId,
        'project.created',
        'Novo ciclo do projeto',
        `"${project.name}" começou um novo ciclo.`,
        { type: 'project', id: newProjectId },
      )
      if (notification) notifications.push(notification)

      for (const task of state.tasks) {
        if (task.projectId !== project.id) continue
        if (independentTaskSeries.has(task.seriesId ?? task.id)) continue
        newTasks.push({
          ...task,
          id: uuid(),
          projectId: newProjectId,
          status: 'todo',
          completedAt: undefined,
          comments: [],
          subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
          tables: tablesForNextCycle(task.tables),
          dueDate: task.dueDate ? applyOffset(appearance, offsetDays(task.dueDate, project.createdAt)) : undefined,
          startDate: task.startDate ? applyOffset(appearance, offsetDays(task.startDate, project.createdAt)) : undefined,
          createdAt: cycleCreatedAt,
          updatedAt: cycleCreatedAt,
          recurrence: undefined,
          seriesId: task.seriesId ?? task.id,
        })
      }
    } catch (error) {
      // Uma regra malformada em um item não pode travar a geração de todos os
      // outros — sem isso, um único projeto com dado inválido fazia a
      // recorrência parar de funcionar para a conta inteira, em toda sessão.
      console.error(`Falha ao gerar recorrência do projeto ${project.id}:`, error)
    }
  }

  // A regra própria vale também dentro de projetos; o vínculo é preservado
  // pelo spread, sem repetir as outras tarefas do projeto.
  for (const task of state.tasks) {
    if (!task.recurrence) continue
    try {
      // A série segue a data de início, ou o prazo (ver taskCycleAnchor).
      const cycle = taskCycleAnchor(task)
      const { dueOffset: offset, startOffset } = cycle
      const appearance = dueTaskCycle(task.recurrence, cycle, today)
      if (!appearance) continue
      if (isSkipped(task.recurrence, appearance)) continue
      const cycleCreatedAt = appearance.toISOString()
      // "Só esta" numa ocorrência anterior: os próximos ciclos usam o modelo
      // guardado na regra, e não os valores editados da tarefa atual.
      const template = task.recurrence.template
      newTasks.push({
        ...task,
        ...(template ? fieldsFromTemplate(template, uuid) : {
          subtasks: task.subtasks.map((s) => ({ ...s, done: false, notFulfilled: false })),
        }),
        tables: tablesForNextCycle(task.tables),
        id: uuid(),
        status: 'todo',
        notFulfilled: false,
        completedAt: undefined,
        comments: [],
        dueDate: offset !== undefined ? applyOffset(appearance, offset) : undefined,
        startDate: startOffset !== undefined ? applyOffset(appearance, startOffset) : undefined,
        createdAt: cycleCreatedAt,
        updatedAt: cycleCreatedAt,
        recurrence: ruleForNextCycle(task.recurrence, appearance),
        seriesId: task.seriesId ?? task.id,
      })
      closedTaskIds.add(task.id)
    } catch (error) {
      console.error(`Falha ao gerar recorrência da tarefa ${task.id}:`, error)
    }
  }

  if (newProjects.length === 0 && newTasks.length === 0) return

  useDataStore.setState((s) => ({
    projects: [...s.projects.map((p) => (closedProjectIds.has(p.id) ? { ...p, recurrence: undefined } : p)), ...newProjects],
    tasks: [...s.tasks.map((t) => (closedTaskIds.has(t.id) ? { ...t, recurrence: undefined } : t)), ...newTasks],
    notifications: [...s.notifications, ...notifications],
  }))
  for (const projectId of new Set(newTasks.map((task) => task.projectId))) {
    reactivateProjectForPendingTask(useDataStore.getState, projectId)
  }

  // Espera os projetos novos serem gravados antes de disparar as tarefas: elas
  // referenciam `project_id` (FK) e, sem esse await, a requisição da tarefa podia
  // chegar ao Postgres antes da do projeto confirmar — a tarefa falhava por
  // violação de chave estrangeira, e como o insert é fire-and-forget, esse erro
  // era simplesmente descartado (nenhuma tarefa do novo ciclo sobrevivia).
  await Promise.allSettled(
    newProjects.map((project) =>
      supabase.from('projects').insert({
        id: project.id,
        workspace_id: project.workspaceId,
        name: project.name,
        description: project.description ?? null,
        color: project.color,
        icon: project.icon ?? null,
        status: project.status,
        due_date: project.dueDate ?? null,
        member_ids: project.memberIds,
        links: project.links,
        order: project.order,
        created_at: project.createdAt,
        recurrence: project.recurrence ?? null,
        series_id: project.seriesId ?? null,
        task_views: project.taskViews ?? [],
        all_tasks_sort: project.allTasksSort ?? null,
      }),
    ),
  )
  for (const id of closedProjectIds) {
    fireAndForget(supabase.from('projects').update({ recurrence: null }).eq('id', id))
  }
  for (const task of newTasks) {
    fireAndForget(
      supabase.from('tasks').insert({
        id: task.id,
        workspace_id: task.workspaceId,
        project_id: task.projectId ?? null,
        title: task.title,
        description: task.description ?? null,
        status: task.status,
        priority: task.priority,
        start_date: task.startDate ?? null,
        due_date: task.dueDate ?? null,
        due_time: task.dueTime ?? null,
        duration_minutes: task.durationMinutes ?? null,
        reminder_minutes: task.reminderMinutes ?? null,
        assignee_ids: task.assigneeIds,
        subtasks: task.subtasks,
        comments: task.comments,
        links: task.links,
        created_at: task.createdAt,
        updated_at: task.updatedAt,
        order: task.order,
        recurrence: task.recurrence ?? null,
        series_id: task.seriesId ?? null,
      }),
    )
  }
  for (const id of closedTaskIds) {
    fireAndForget(supabase.from('tasks').update({ recurrence: null }).eq('id', id))
  }
}

// Chamado sempre que uma tarefa passa a `done`. Quando o usuário escolheu, em
// Configurações > Tarefas concluídas, pular a pergunta de "manter em ativos ou
// concluir" (ver ProjectDetailPage), e essa foi a última tarefa pendente do
// projeto, conclui o projeto direto — sem esperar ele abrir a tela do projeto.
function maybeAutoCompleteProject(get: () => DataState, projectId: string | undefined) {
  if (!projectId) return
  if (!useAuthStore.getState().profile?.autoCompleteProjects) return
  const project = get().projects.find((p) => p.id === projectId)
  if (!project || project.status !== 'active') return
  const projectTasks = get().tasks.filter((t) => t.projectId === projectId)
  if (projectTasks.length === 0 || !projectTasks.every((t) => t.status === 'done')) return
  get().updateProject(projectId, { status: 'completed' })
}

// Uma tarefa pendente quebra o "100% concluído" que levou o projeto a ficar
// concluído (ou a ter a decisão de "manter em ativos" registrada). Vale para
// tarefas reabertas, recém-criadas e recém-vinculadas ao projeto.
function reactivateProjectForPendingTask(get: () => DataState, projectId: string | undefined) {
  if (!projectId) return
  const project = get().projects.find((p) => p.id === projectId)
  if (!project) return
  const patch: Partial<Project> = {}
  if (project.status === 'completed') patch.status = 'active'
  if (project.completionAck) patch.completionAck = false
  if (Object.keys(patch).length > 0) get().updateProject(projectId, patch)
}

// Notificações são sempre por destinatário. Para eventos de workspace (tarefa
// delegada, projeto criado etc.) o destinatário é o próprio usuário que executou
// a ação — isso sincroniza o "feed de atividade" entre os dispositivos dele. Já
// persiste no Supabase aqui mesmo para não precisar repetir isso em cada chamador.
// Retorna `undefined` quando o usuário desligou esse tipo de notificação nas
// configurações: nada é gravado, então nem a lista do app nem o push do sistema
// (disparado por trigger no insert) acontecem.
function makeNotification(
  userId: string,
  workspaceId: string | undefined,
  event: NotificationEvent,
  title: string,
  body: string,
  entity?: { type: Notification['entityType']; id: string },
): Notification | undefined {
  if (!isNotificationEventEnabled(event)) return undefined
  const notification: Notification = {
    id: uuid(),
    workspaceId,
    title,
    body,
    read: false,
    createdAt: now(),
    type: NOTIFICATION_EVENTS[event].type,
    entityType: entity?.type,
    entityId: entity?.id,
  }
  fireAndForget(
    supabase.from('notifications').insert({
      id: notification.id,
      user_id: userId,
      workspace_id: notification.workspaceId ?? null,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      read: notification.read,
      created_at: notification.createdAt,
      entity_type: notification.entityType ?? null,
      entity_id: notification.entityId ?? null,
    }),
  )
  return notification
}

// Açúcar para os call sites: `makeNotification` pode devolver undefined quando o
// tipo está desligado, e nesse caso a lista segue intacta.
function appendNotification(list: Notification[], notification: Notification | undefined): Notification[] {
  return notification ? [...list, notification] : list
}

export function defaultLayout(): DashboardLayout {
  return {
    widgets: WIDGET_TYPES.map((type, index) => ({
      id: `w-${type}`,
      type,
      size: WIDGET_CATALOG[type].defaultSize,
      visible: true,
      order: index,
    })),
  }
}

// Garante que todo tipo do catálogo tenha uma entrada no layout salvo — necessário
// porque novos tipos de widget (ex.: shortcuts, utility) podem ter sido adicionados
// depois que o usuário já tinha um layout persistido no localStorage. Também corrige
// tamanhos salvos que deixaram de ser permitidos para o tipo (ex.: allowedSizes reduzido).
function normalizeLayout(layout: DashboardLayout): DashboardLayout {
  const existingTypes = new Set(layout.widgets.map((w) => w.type))
  const missing = WIDGET_TYPES.filter((type) => !existingTypes.has(type))
  const maxOrder = layout.widgets.reduce((max, w) => Math.max(max, w.order), -1)

  const fixedSizes = layout.widgets.map((w) =>
    WIDGET_CATALOG[w.type].allowedSizes.includes(w.size) ? w : { ...w, size: WIDGET_CATALOG[w.type].defaultSize },
  )

  if (missing.length === 0) return { widgets: fixedSizes }

  const appended = missing.map((type, i) => ({
    id: `w-${type}`,
    type,
    size: WIDGET_CATALOG[type].defaultSize,
    visible: false,
    order: maxOrder + 1 + i,
  }))
  return { widgets: [...fixedSizes, ...appended] }
}

type WorkspaceLayouts = Partial<Record<DashboardViewport, DashboardLayout>>

function persistLayout(userId: string, workspaceId: string, viewport: DashboardViewport, layout: DashboardLayout) {
  fireAndForget(
    supabase
      .from('dashboard_layouts')
      .upsert(
        { user_id: userId, workspace_id: workspaceId, viewport, widgets: layout.widgets, updated_at: now() },
        { onConflict: 'user_id,workspace_id,viewport' },
      ),
  )
}

interface DataState {
  loading: boolean
  profileSizeMigrated: boolean
  workspaces: Workspace[]
  currentWorkspaceId: string
  // Papel do usuário atual em cada workspace da qual participa — usado para
  // decidir quem pode remover outros membros (só o dono) ou só sair sozinho.
  workspaceRoles: Record<string, 'owner' | 'member'>
  projects: Project[]
  tasks: Task[]
  team: TeamMember[]
  notifications: Notification[]
  chatMessages: ChatMessage[]
  reactions: MessageReaction[]
  files: ProjectFile[]
  // Layout do painel modular por workspace e viewport — mobile e desktop têm
  // organizações independentes, sincronizadas via Supabase.
  layouts: Record<string, WorkspaceLayouts>
  // Itens apagados (deleted_at preenchido) da workspace atual — carregados sob
  // demanda por `fetchTrash()` (não faz parte da carga normal do workspace),
  // ficam disponíveis por 30 dias até a purga automática. Ver Etapa 2 da
  // correção #8.
  trash: { projects: Project[]; tasks: Task[]; files: ProjectFile[] }
  trashLoading: boolean

  seedIfEmpty: () => Promise<void>
  // Reavalia recorrências vencidas sem recarregar o workspace inteiro do
  // Supabase — chamada quando a aba volta a ficar visível (ver AppShell), já
  // que `seedIfEmpty` só roda uma vez, no mount do Dashboard.
  checkDueRecurrences: () => void
  resetWorkspaceData: () => void
  migrateProfileSizeIfNeeded: () => void
  // Chamado pelo authStore quando o usuário edita nome/cor do avatar em
  // Configurações — mantém a entrada "isSelf" em sincronia em todos os
  // workspaces (senão o roster de equipe/atribuição de tarefas mostraria um
  // nome desatualizado mesmo com o header já refletindo o novo).
  syncSelfProfile: (patch: { name?: string; avatarColor?: string; avatarUrl?: string }) => void

  // Workspaces
  addWorkspace: (name: string, color: string) => string
  switchWorkspace: (id: string) => void
  updateWorkspace: (
    id: string,
    patch: { name?: string; color?: string; defaultAssigneeId?: string },
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  deleteWorkspace: (id: string) => void

  // Equipe do workspace
  addTeamMember: (data: { name: string; role: string; avatarColor: string; linkedUserId?: string }) => void
  // Só o dono do workspace pode remover outro membro (revoga acesso de verdade
  // quando é um contato real). Sem efeito e sem chamada ao banco se quem chama
  // não for dono ou tentar remover a própria entrada.
  removeTeamMember: (memberId: string) => void
  // Sai de uma workspace da qual não é dono (dono usa `deleteWorkspace`). Sem
  // efeito se for a única workspace restante ou se quem chama for o dono.
  leaveWorkspace: (workspaceId: string) => void
  // Só o dono atual pode chamar, e só pra outro membro já existente na
  // workspace — transfere role='owner' + workspaces.created_by atomicamente
  // (RPC valida tudo de novo no servidor; ver 20260910160000). Quem chama
  // vira 'member' na mesma operação.
  transferOwnership: (workspaceId: string, newOwnerId: string) => Promise<{ ok: true } | { ok: false; error: string }>

  // Projects
  addProject: (data: Omit<Project, 'id' | 'workspaceId' | 'createdAt' | 'order' | 'completionAck' | 'taskViews'> & { taskViews?: TaskView[] }) => string
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string) => void
  reorderProjects: (orderedIds: string[]) => void
  addChatMessage: (projectId: string, authorId: string, text: string) => void
  toggleReaction: (target: { chatMessageId: string } | { taskId: string; commentId: string }, emoji: string) => void
  // Devolve o id do arquivo registrado.
  addFile: (data: Omit<ProjectFile, 'id' | 'createdAt'>) => string
  removeFile: (id: string) => void
  linkFileToProject: (fileId: string, projectId: string) => void
  unlinkFileFromProject: (fileId: string, projectId: string) => void
  linkFileToTask: (fileId: string, taskId: string) => void
  unlinkFileFromTask: (fileId: string, taskId: string) => void

  // Tasks
  addTask: (data: Partial<Task> & { title: string }) => string
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void
  // Salva as visualizações da aba Tarefas do projeto, sem gerar notificação.
  setProjectTaskViews: (projectId: string, views: TaskView[]) => void
  setProjectAllTasksSort: (projectId: string, sort: TaskViewSort) => void
  // Reordena as tarefas cujo id está em `orderedIds` (0..n-1, na ordem dada) —
  // quem chama já filtrou pelo projeto (ou grupo) que está sendo reordenado.
  reorderTasks: (orderedIds: string[]) => void
  // Clique no círculo: pendente -> concluída; concluída ou não cumprida -> pendente.
  toggleTaskStatus: (id: string) => void
  // Escolha direta no menu do círculo (botão direito ou segurar o dedo).
  setTaskCompletion: (id: string, state: CompletionState) => void

  // Lixeira (ver Etapa 2 da correção #8) — busca os itens apagados da
  // workspace atual; restaura devolve o item ao estado principal (projects/
  // tasks/files) e o remove de `trash`. As três `restore*` retornam
  // {ok:false} com uma mensagem quando a RPC recusa (ex.: sem permissão,
  // tarefa cujo projeto ainda está na lixeira) — diferente do resto da
  // store, que é otimista: aqui a UI da lixeira precisa saber na hora se
  // falhou, para não achar que restaurou quando não restaurou.
  fetchTrash: () => Promise<void>
  restoreProject: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
  restoreTask: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
  restoreFile: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
  setTaskStatus: (id: string, status: TaskStatus) => void
  addSubtask: (taskId: string, title: string) => void
  editSubtask: (taskId: string, subtaskId: string, title: string) => void
  toggleSubtask: (taskId: string, subtaskId: string) => void
  setSubtaskCompletion: (taskId: string, subtaskId: string, state: CompletionState) => void
  removeSubtask: (taskId: string, subtaskId: string) => void
  // Reordena as subtarefas de uma tarefa (a ordem é a posição no array
  // `subtasks`, sem coluna própria — mesma ideia de `reorderTasks`).
  reorderSubtasks: (taskId: string, orderedIds: string[]) => void
  addComment: (taskId: string, authorId: string, text: string) => void

  // Notifications
  markNotificationRead: (id: string) => void
  markNotificationUnread: (id: string) => void
  markAllNotificationsRead: () => void
  deleteNotification: (id: string) => void
  deleteAllNotifications: () => void
  // Ponto de entrada público para outras stores (ex.: contactsStore) gerarem uma
  // notificação sem duplicar a lógica de criação — usado para eventos de conta que
  // não pertencem a nenhum workspace específico (ex.: contato aceitou convite).
  addNotification: (event: NotificationEvent, title: string, body: string, workspaceId?: string) => void

  // Dashboard layout
  setLayout: (layout: DashboardLayout) => void
  resetLayout: () => void
  toggleWidgetVisible: (widgetId: string) => void
  resizeWidget: (widgetId: string, size: WidgetSize) => void
  reorderWidgets: (orderedIds: string[]) => void
}

let realtimeChannel: RealtimeChannel | null = null

function teardownRealtime() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel)
    realtimeChannel = null
  }
}

function setupRealtime() {
  teardownRealtime()
  realtimeChannel = supabase
    .channel('taskez-workspace-data')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'workspaces' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<WorkspaceRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ workspaces: state.workspaces.filter((w) => w.id !== oldId) }))
        return
      }
      const workspace = mapWorkspace(p.new as WorkspaceRow)
      useDataStore.setState((state) => {
        const exists = state.workspaces.some((w) => w.id === workspace.id)
        return { workspaces: exists ? state.workspaces.map((w) => (w.id === workspace.id ? workspace : w)) : [...state.workspaces, workspace] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'workspace_members' }, () => {
      // Composição do workspace mudou (fui adicionado/removido) — mais simples e
      // seguro refazer o carregamento completo do que reconciliar incrementalmente.
      void useDataStore.getState().seedIfEmpty()
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<TeamMemberRow>
      const currentUserId = useAuthStore.getState().currentUserId
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ team: state.team.filter((m) => m.id !== oldId) }))
        return
      }
      const member = mapTeamMember(p.new as TeamMemberRow, currentUserId)
      useDataStore.setState((state) => {
        const exists = state.team.some((m) => m.id === member.id)
        return { team: exists ? state.team.map((m) => (m.id === member.id ? member : m)) : [...state.team, member] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<ProjectRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ projects: state.projects.filter((pr) => pr.id !== oldId) }))
        return
      }
      const project = mapProject(p.new as ProjectRow)
      useDataStore.setState((state) => {
        // Foi pra lixeira (soft-delete) em outra sessão/dispositivo: some da
        // lista ativa igual a um DELETE de verdade — a tela de Lixeira busca
        // esses itens separadamente, sob demanda (fetchTrash), não por aqui.
        if (project.deletedAt) return { projects: state.projects.filter((pr) => pr.id !== project.id) }
        const exists = state.projects.some((pr) => pr.id === project.id)
        return { projects: exists ? state.projects.map((pr) => (pr.id === project.id ? project : pr)) : [...state.projects, project] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<TaskRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ tasks: state.tasks.filter((t) => t.id !== oldId) }))
        return
      }
      if (isStaleOwnEcho((p.new as TaskRow).id, (p.new as TaskRow).updated_at)) return
      const task = mapTask(p.new as TaskRow)
      useDataStore.setState((state) => {
        if (task.deletedAt) return { tasks: state.tasks.filter((t) => t.id !== task.id) }
        const exists = state.tasks.some((t) => t.id === task.id)
        return { tasks: exists ? state.tasks.map((t) => (t.id === task.id ? task : t)) : [...state.tasks, task] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<ChatMessageRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ chatMessages: state.chatMessages.filter((m) => m.id !== oldId) }))
        return
      }
      const message = mapChatMessage(p.new as ChatMessageRow)
      useDataStore.setState((state) => {
        const exists = state.chatMessages.some((m) => m.id === message.id)
        return { chatMessages: exists ? state.chatMessages.map((m) => (m.id === message.id ? message : m)) : [...state.chatMessages, message] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<MessageReactionRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ reactions: state.reactions.filter((r) => r.id !== oldId) }))
        return
      }
      const reaction = mapMessageReaction(p.new as MessageReactionRow)
      useDataStore.setState((state) => {
        const exists = state.reactions.some((r) =>
          r.id === reaction.id
          || (r.userId === reaction.userId
            && (reaction.chatMessageId
              ? r.chatMessageId === reaction.chatMessageId
              : r.taskId === reaction.taskId && r.commentId === reaction.commentId)),
        )
        return {
          reactions: exists
            ? state.reactions.map((r) => (
              r.id === reaction.id
              || (r.userId === reaction.userId
                && (reaction.chatMessageId
                  ? r.chatMessageId === reaction.chatMessageId
                  : r.taskId === reaction.taskId && r.commentId === reaction.commentId))
                ? reaction : r
            ))
            : [...state.reactions, reaction],
        }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'files' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<ProjectFileRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ files: state.files.filter((f) => f.id !== oldId) }))
        return
      }
      const file = mapProjectFile(p.new as ProjectFileRow)
      useDataStore.setState((state) => {
        if (file.deletedAt) return { files: state.files.filter((f) => f.id !== file.id) }
        const exists = state.files.some((f) => f.id === file.id)
        return { files: exists ? state.files.map((f) => (f.id === file.id ? file : f)) : [...state.files, file] }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'dashboard_layouts' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<DashboardLayoutRow>
      if (p.eventType === 'DELETE') {
        const oldRow = p.old as { workspace_id?: string; viewport?: DashboardViewport }
        const oldWorkspaceId = oldRow.workspace_id
        const oldViewport = oldRow.viewport
        if (!oldWorkspaceId || !oldViewport) return
        useDataStore.setState((state) => {
          const workspaceLayouts = { ...state.layouts[oldWorkspaceId] }
          delete workspaceLayouts[oldViewport]
          if (Object.keys(workspaceLayouts).length > 0) {
            return { layouts: { ...state.layouts, [oldWorkspaceId]: workspaceLayouts } }
          }
          const { [oldWorkspaceId]: _removed, ...rest } = state.layouts
          return { layouts: rest }
        })
        return
      }
      const row = p.new as DashboardLayoutRow
      const layout = normalizeLayout({ widgets: row.widgets })
      useDataStore.setState((state) => ({
        layouts: {
          ...state.layouts,
          [row.workspace_id]: { ...state.layouts[row.workspace_id], [row.viewport]: layout },
        },
      }))
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, (payload) => {
      const p = payload as RealtimePostgresChangesPayload<NotificationRow>
      if (p.eventType === 'DELETE') {
        const oldId = (p.old as { id?: string }).id
        if (!oldId) return
        useDataStore.setState((state) => ({ notifications: state.notifications.filter((n) => n.id !== oldId) }))
        return
      }
      const notification = mapNotification(p.new as NotificationRow)
      useDataStore.setState((state) => {
        const exists = state.notifications.some((n) => n.id === notification.id)
        return {
          notifications: exists
            ? state.notifications.map((n) => (n.id === notification.id ? notification : n))
            : [...state.notifications, notification],
        }
      })
    })
    .subscribe()
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      loading: false,
      profileSizeMigrated: false,
      workspaces: [],
      currentWorkspaceId: '',
      workspaceRoles: {},
      projects: [],
      tasks: [],
      team: [],
      notifications: [],
      chatMessages: [],
      reactions: [],
      files: [],
      layouts: {},
      trash: { projects: [], tasks: [], files: [] },
      trashLoading: false,

      // Carrega os workspaces do usuário logado a partir do Supabase. Se ele nunca
      // teve nenhum, cria o primeiro (com ele mesmo na equipe) — tudo já gravado no
      // backend, pronto para convidar colaboradores reais depois.
      seedIfEmpty: async () => {
        if (get().loading) return
        const userId = useAuthStore.getState().currentUserId
        if (!userId) return
        set({ loading: true })

        // `order by joined_at` garante que o fallback de `currentWorkspaceId`
        // abaixo (workspaces[0]) seja sempre a workspace mais antiga do usuário
        // em vez de uma ordem arbitrária do Postgres — sem isso, quem tem mais
        // de uma workspace podia cair, a cada sessão, numa workspace diferente
        // da que estava vendo.
        const { data: memberRows } = await supabase
          .from('workspace_members')
          .select('workspace_id, role, workspaces(*)')
          .eq('user_id', userId)
          .order('joined_at')

        const workspaceRows = (memberRows ?? [])
          .map((r) => r.workspaces as unknown as WorkspaceRow | null)
          .filter((w): w is WorkspaceRow => Boolean(w))

        if (workspaceRows.length > 0) {
          const workspaces = workspaceRows.map(mapWorkspace)
          const workspaceIds = workspaces.map((w) => w.id)
          const workspaceRoles = Object.fromEntries(
            (memberRows ?? []).map((r) => [r.workspace_id as string, (r.role as string) === 'owner' ? 'owner' : 'member']),
          ) as Record<string, 'owner' | 'member'>
          const [
            { data: teamRows },
            { data: projectRows },
            { data: taskRows },
            { data: chatRows },
            { data: reactionRows },
            { data: fileRows },
            { data: notificationRows },
            { data: layoutRows },
          ] = await Promise.all([
            supabase.from('team_members').select('*').in('workspace_id', workspaceIds),
            // .is('deleted_at', null): itens na lixeira (ver Etapa 2 da correção
            // #8) não entram na carga normal — só a tela de Lixeira os busca,
            // sob demanda, via fetchTrash().
            supabase.from('projects').select('*').in('workspace_id', workspaceIds).is('deleted_at', null),
            supabase.from('tasks').select('*').in('workspace_id', workspaceIds).is('deleted_at', null),
            supabase.from('chat_messages').select('*').in('workspace_id', workspaceIds),
            supabase.from('message_reactions').select('*').in('workspace_id', workspaceIds),
            supabase.from('files').select('*').in('workspace_id', workspaceIds).is('deleted_at', null),
            // Sem filtro de workspace: RLS já restringe a `user_id = auth.uid()`,
            // e notificações de conta (contato aceito etc.) não têm workspace_id.
            supabase.from('notifications').select('*').order('created_at', { ascending: true }),
            supabase.from('dashboard_layouts').select('*').eq('user_id', userId).in('workspace_id', workspaceIds),
          ])
          const allNotifications = (notificationRows ?? []).map((r) => mapNotification(r as NotificationRow))
          const syncedLayouts = (layoutRows ?? []).reduce<Record<string, WorkspaceLayouts>>((result, value) => {
            const row = value as DashboardLayoutRow
            result[row.workspace_id] = {
              ...result[row.workspace_id],
              [row.viewport]: normalizeLayout({ widgets: row.widgets }),
            }
            return result
          }, {})
          const staleNotificationIds = allNotifications.filter(isNotificationStale).map((n) => n.id)
          if (staleNotificationIds.length > 0) {
            fireAndForget(supabase.from('notifications').delete().in('id', staleNotificationIds))
          }
          set((state) => ({
            loading: false,
            workspaces,
            workspaceRoles,
            currentWorkspaceId: state.currentWorkspaceId && workspaceIds.includes(state.currentWorkspaceId) ? state.currentWorkspaceId : workspaces[0]!.id,
            team: (teamRows ?? []).map((r) => mapTeamMember(r as TeamMemberRow, userId)),
            projects: (projectRows ?? []).map((r) => mapProject(r as ProjectRow)),
            tasks: (taskRows ?? []).map((r) => mapTask(r as TaskRow)),
            chatMessages: (chatRows ?? []).map((r) => mapChatMessage(r as ChatMessageRow)),
            reactions: (reactionRows ?? []).map((r) => mapMessageReaction(r as MessageReactionRow)),
            files: (fileRows ?? []).map((r) => mapProjectFile(r as ProjectFileRow)),
            notifications: allNotifications.filter((n) => !isNotificationStale(n)),
            // Preserva rascunhos locais (persistidos no localStorage) de workspaces
            // que ainda não têm linha no Supabase; sobrescreve com o que já está
            // sincronizado para as demais.
            layouts: {
              ...state.layouts,
              ...Object.fromEntries(
                Object.entries(syncedLayouts).map(([workspaceId, layouts]) => [
                  workspaceId,
                  { ...state.layouts[workspaceId], ...layouts },
                ]),
              ),
            },
          }))
          // Corrige contas antigas cuja entrada "isSelf" ainda ficou salva como o
          // placeholder genérico "Você" em vez do nome real do perfil.
          const profileName = useAuthStore.getState().profile?.name
          const selfRow = (teamRows ?? []).find((r) => (r as TeamMemberRow).linked_user_id === userId)
          if (profileName && selfRow && (selfRow as TeamMemberRow).name !== profileName) {
            get().syncSelfProfile({ name: profileName })
          }
          void generateDueRecurrences(userId)
          setupRealtime()
          return
        }

        // Primeira vez deste usuário: cria um workspace padrão e coloca ele mesmo na equipe.
        const profile = useAuthStore.getState().profile
        const workspaceId = uuid()
        const workspace: Workspace = { id: workspaceId, name: 'Meu workspace', color: '#7C5CFF', createdAt: now() }
        const selfMember: TeamMember = {
          id: uuid(),
          workspaceId,
          name: profile?.name ?? 'Você',
          role: 'Organizador(a)',
          avatarColor: profile?.avatarColor ?? '#7C5CFF',
          avatarUrl: profile?.avatarUrl,
          status: 'online',
          workload: 0,
          linkedUserId: userId,
          isSelf: true,
        }
        const { data: notificationRows } = await supabase.from('notifications').select('*').order('created_at', { ascending: true })
        const freshNotifications = (notificationRows ?? [])
          .map((r) => mapNotification(r as NotificationRow))
          .filter((n) => !isNotificationStale(n))
        set({
          loading: false,
          workspaces: [workspace],
          workspaceRoles: { [workspaceId]: 'owner' },
          currentWorkspaceId: workspaceId,
          team: [selfMember],
          projects: [],
          tasks: [],
          chatMessages: [],
          reactions: [],
          files: [],
          notifications: freshNotifications,
        })
        await supabase.from('workspaces').insert({ id: workspaceId, name: workspace.name, color: workspace.color, created_by: userId })
        await supabase.from('workspace_members').insert({ workspace_id: workspaceId, user_id: userId, role: 'owner' })
        await supabase.from('team_members').insert({
          id: selfMember.id,
          workspace_id: workspaceId,
          name: selfMember.name,
          role: selfMember.role,
          avatar_color: selfMember.avatarColor,
          avatar_url: selfMember.avatarUrl ?? null,
          status: selfMember.status,
          workload: selfMember.workload,
          linked_user_id: userId,
        })
        setupRealtime()
      },

      // Versão leve de checagem de recorrência (mais purga de notificações
      // velhas): usa o que já está em memória (sem refetch do workspace
      // inteiro). `loading`/ausência de workspace carregado servem de guarda
      // para não rodar antes do primeiro `seedIfEmpty` ou em cima de um
      // recarregamento em andamento.
      checkDueRecurrences: () => {
        if (get().loading) return
        const userId = useAuthStore.getState().currentUserId
        if (!userId || get().workspaces.length === 0) return
        void generateDueRecurrences(userId)

        const staleIds = get().notifications.filter(isNotificationStale).map((n) => n.id)
        if (staleIds.length > 0) {
          set((state) => ({ notifications: state.notifications.filter((n) => !staleIds.includes(n.id)) }))
          fireAndForget(supabase.from('notifications').delete().in('id', staleIds))
        }
      },

      resetWorkspaceData: () => {
        teardownRealtime()
        set({
          loading: false,
          workspaces: [],
          workspaceRoles: {},
          currentWorkspaceId: '',
          projects: [],
          tasks: [],
          team: [],
          chatMessages: [],
          reactions: [],
          files: [],
          notifications: [],
          // `layouts` nunca era limpo aqui — num dispositivo compartilhado, o
          // painel modular da conta anterior ficava preso no localStorage e
          // vazava pra sessão da próxima pessoa a logar (correção #19 da
          // auditoria). `trash` também precisa esvaziar — item na lixeira de
          // um usuário não deve sobreviver visível pro próximo a logar.
          layouts: {},
          trash: { projects: [], tasks: [], files: [] },
        })
      },

      syncSelfProfile: (patch) => {
        const userId = useAuthStore.getState().currentUserId
        if (!userId) return
        set((state) => ({
          team: state.team.map((m) => (m.isSelf ? { ...m, ...patch } : m)),
        }))
        const row: Record<string, string | null> = {}
        if (patch.name !== undefined) row.name = patch.name
        if (patch.avatarColor !== undefined) row.avatar_color = patch.avatarColor
        if ('avatarUrl' in patch) row.avatar_url = patch.avatarUrl ?? null
        if (Object.keys(row).length > 0) {
          fireAndForget(supabase.from('team_members').update(row).eq('linked_user_id', userId))
        }
      },

      // O widget "profile" deixou de ter um único tamanho ('M'). O que antes era o
      // único visual disponível agora é o tamanho 'S'; quem já tinha esse widget
      // salvo como 'M' migra uma única vez para 'S', para não ganhar as novas
      // estatísticas sem ter escolhido isso. Precisa ser uma action de verdade (via
      // `set`) e não uma mutação dentro de `onRehydrateStorage`, que não persiste.
      migrateProfileSizeIfNeeded: () => {
        if (get().profileSizeMigrated) return
        set((state) => ({
          profileSizeMigrated: true,
          layouts: Object.fromEntries(
            Object.entries(state.layouts).map(([workspaceId, layouts]) => [
              workspaceId,
              Object.fromEntries(
                Object.entries(layouts).map(([viewport, layout]) => [
                  viewport,
                  {
                    widgets: layout.widgets.map((w) =>
                      w.type === 'profile' && w.size === 'M' ? { ...w, size: 'S' as const } : w,
                    ),
                  },
                ]),
              ),
            ]),
          ),
        }))
      },

      addWorkspace: (name, color) => {
        const id = uuid()
        const userId = useAuthStore.getState().currentUserId
        const profile = useAuthStore.getState().profile
        const selfMember: TeamMember = {
          id: uuid(),
          workspaceId: id,
          name: profile?.name ?? 'Você',
          role: 'Organizador(a)',
          avatarColor: profile?.avatarColor ?? '#7C5CFF',
          avatarUrl: profile?.avatarUrl,
          status: 'online',
          workload: 0,
          linkedUserId: userId ?? undefined,
          isSelf: true,
        }
        set((state) => ({
          workspaces: [...state.workspaces, { id, name: name.trim(), color, createdAt: now() }],
          workspaceRoles: { ...state.workspaceRoles, [id]: 'owner' },
          team: [...state.team, selfMember],
          currentWorkspaceId: id,
        }))
        if (userId) {
          void (async () => {
            await supabase.from('workspaces').insert({ id, name: name.trim(), color, created_by: userId })
            await supabase.from('workspace_members').insert({ workspace_id: id, user_id: userId, role: 'owner' })
            await supabase.from('team_members').insert({
              id: selfMember.id,
              workspace_id: id,
              name: selfMember.name,
              role: selfMember.role,
              avatar_color: selfMember.avatarColor,
              avatar_url: selfMember.avatarUrl ?? null,
              status: selfMember.status,
              workload: selfMember.workload,
              linked_user_id: userId,
            })
          })()
        }
        return id
      },
      switchWorkspace: (id) => set({ currentWorkspaceId: id }),
      updateWorkspace: async (id, patch) => {
        const { data, error } = await supabase
          .from('workspaces')
          .update({
            ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
            ...(patch.color !== undefined ? { color: patch.color } : {}),
            ...('defaultAssigneeId' in patch ? { default_assignee_id: patch.defaultAssigneeId ?? null } : {}),
          })
          .eq('id', id)
          .select()
          .single()

        if (error || !data) {
          console.error('[updateWorkspace] não foi possível atualizar a workspace', error)
          return { ok: false, error: 'Não foi possível salvar a workspace. Verifique sua conexão e tente novamente.' }
        }

        const updatedWorkspace = mapWorkspace(data as WorkspaceRow)
        set((state) => ({
          workspaces: state.workspaces.map((workspace) =>
            workspace.id === id ? updatedWorkspace : workspace,
          ),
        }))
        return { ok: true }
      },
      deleteWorkspace: (id) => {
        set((state) => {
          if (state.workspaces.length <= 1) return state
          const projectIds = new Set(state.projects.filter((p) => p.workspaceId === id).map((p) => p.id))
          const nextWorkspaceId =
            state.currentWorkspaceId === id
              ? state.workspaces.find((w) => w.id !== id)!.id
              : state.currentWorkspaceId
          const { [id]: _removedRole, ...workspaceRoles } = state.workspaceRoles
          const { [id]: _removedLayout, ...layouts } = state.layouts
          return {
            workspaces: state.workspaces.filter((w) => w.id !== id),
            workspaceRoles,
            layouts,
            currentWorkspaceId: nextWorkspaceId,
            projects: state.projects.filter((p) => p.workspaceId !== id),
            tasks: state.tasks.filter((t) => t.workspaceId !== id),
            team: state.team.filter((m) => m.workspaceId !== id),
            notifications: state.notifications.filter((n) => n.workspaceId !== id),
            chatMessages: state.chatMessages.filter((m) => !projectIds.has(m.projectId)),
            files: state.files.filter((f) => f.workspaceId !== id),
          }
        })
        // Exclusão em cascata (workspace_members/team_members/projects/tasks) já é
        // resolvida pelas foreign keys "on delete cascade" no banco.
        fireAndForget(supabase.from('workspaces').delete().eq('id', id))
      },

      // Só o dono do workspace pode remover outro membro — a UI só mostra o
      // botão nesse caso, mas a guarda fica aqui também porque a policy do
      // banco (`is_workspace_owner`) é a fonte da verdade real de qualquer forma.
      removeTeamMember: (memberId) => {
        const member = get().team.find((m) => m.id === memberId)
        if (!member || member.isSelf) return
        if (get().workspaceRoles[member.workspaceId] !== 'owner') return
        const unassignedTaskIds: string[] = []
        set((state) => ({
          team: state.team.filter((m) => m.id !== memberId),
          tasks: state.tasks.map((t) => {
            if (t.workspaceId !== member.workspaceId || !t.assigneeIds.includes(memberId)) return t
            unassignedTaskIds.push(t.id)
            return { ...t, assigneeIds: t.assigneeIds.filter((id) => id !== memberId) }
          }),
        }))
        fireAndForget(supabase.from('team_members').delete().eq('id', memberId))
        for (const taskId of unassignedTaskIds) {
          const task = get().tasks.find((t) => t.id === taskId)
          if (task) fireAndForget(supabase.from('tasks').update({ assignee_ids: task.assigneeIds }).eq('id', taskId))
        }
        // Revoga o acesso de fato — sem isso a pessoa continuaria enxergando o
        // workspace via `workspace_members` mesmo tendo sumido do roster visual.
        if (member.linkedUserId) {
          fireAndForget(
            supabase.from('workspace_members').delete().eq('workspace_id', member.workspaceId).eq('user_id', member.linkedUserId),
          )
        }
      },

      // Sair de uma workspace da qual não é dono. O dono usa `deleteWorkspace`
      // (ou transfere a titularidade primeiro, via `transferOwnership`, se
      // quiser sair sem apagar a workspace para os demais).
      leaveWorkspace: (workspaceId) => {
        const userId = useAuthStore.getState().currentUserId
        if (!userId) return
        if (get().workspaces.length <= 1) return
        if (get().workspaceRoles[workspaceId] === 'owner') return
        set((state) => {
          const projectIds = new Set(state.projects.filter((p) => p.workspaceId === workspaceId).map((p) => p.id))
          const nextWorkspaceId =
            state.currentWorkspaceId === workspaceId
              ? state.workspaces.find((w) => w.id !== workspaceId)!.id
              : state.currentWorkspaceId
          const { [workspaceId]: _removedRole, ...workspaceRoles } = state.workspaceRoles
          const { [workspaceId]: _removedLayout, ...layouts } = state.layouts
          return {
            workspaces: state.workspaces.filter((w) => w.id !== workspaceId),
            workspaceRoles,
            layouts,
            currentWorkspaceId: nextWorkspaceId,
            projects: state.projects.filter((p) => p.workspaceId !== workspaceId),
            tasks: state.tasks.filter((t) => t.workspaceId !== workspaceId),
            team: state.team.filter((m) => m.workspaceId !== workspaceId),
            notifications: state.notifications.filter((n) => n.workspaceId !== workspaceId),
            chatMessages: state.chatMessages.filter((m) => !projectIds.has(m.projectId)),
            files: state.files.filter((f) => f.workspaceId !== workspaceId),
          }
        })
        // Diferente de `deleteWorkspace`: só a própria participação sai, o
        // workspace continua existindo para os outros membros.
        fireAndForget(supabase.from('team_members').delete().eq('workspace_id', workspaceId).eq('linked_user_id', userId))
        fireAndForget(supabase.from('workspace_members').delete().eq('workspace_id', workspaceId).eq('user_id', userId))
        fireAndForget(supabase.from('dashboard_layouts').delete().eq('workspace_id', workspaceId).eq('user_id', userId))
      },

      transferOwnership: async (workspaceId, newOwnerId) => {
        const { error } = await supabase.rpc('transfer_workspace_ownership', {
          p_workspace_id: workspaceId,
          p_new_owner_id: newOwnerId,
        })
        if (error) return { ok: false, error: 'Não foi possível transferir a titularidade.' }
        // Otimista só pra quem chamou (a RPC já validou que é o dono atual):
        // o resto (o novo dono ver o próprio papel mudar, em qualquer sessão
        // dele) chega via o realtime de `workspace_members`, que já dispara
        // `seedIfEmpty()` de novo a cada mudança nessa tabela.
        set((state) => ({ workspaceRoles: { ...state.workspaceRoles, [workspaceId]: 'member' } }))
        return { ok: true }
      },

      addTeamMember: (data) => {
        const id = uuid()
        const workspaceId = get().currentWorkspaceId
        const currentUserId = useAuthStore.getState().currentUserId!
        set((state) => ({
          team: [
            ...state.team,
            {
              id,
              workspaceId,
              name: data.name,
              role: data.role,
              avatarColor: data.avatarColor,
              status: 'offline',
              workload: 0,
              linkedUserId: data.linkedUserId,
              isSelf: data.linkedUserId !== undefined && data.linkedUserId === currentUserId,
            },
          ],
          notifications: appendNotification(
            state.notifications,
            makeNotification(currentUserId, workspaceId, 'team.member_added', 'Novo membro na equipe', `${data.name} entrou na equipe do workspace.`),
          ),
        }))
        fireAndForget(
          supabase.from('team_members').insert({
            id,
            workspace_id: workspaceId,
            name: data.name,
            role: data.role,
            avatar_color: data.avatarColor,
            status: 'offline',
            workload: 0,
            linked_user_id: data.linkedUserId ?? null,
          }),
        )
        // Se é um contato real, garante acesso de fato ao workspace (RLS depende disso).
        if (data.linkedUserId) {
          fireAndForget(
            supabase.from('workspace_members').upsert({ workspace_id: workspaceId, user_id: data.linkedUserId }, { onConflict: 'workspace_id,user_id' }),
          )
        }
      },

      addProject: (data) => {
        const id = uuid()
        const workspaceId = get().currentWorkspaceId
        const userId = useAuthStore.getState().currentUserId!
        const order = Math.max(-1, ...get().projects.filter((p) => p.workspaceId === workspaceId).map((p) => p.order)) + 1
        // A própria id vira a raiz da série na primeira vez que a recorrência
        // é ligada — carregado adiante em todo ciclo gerado a partir daqui.
        const seriesId = data.recurrence ? id : undefined
        set((state) => ({
          projects: [...state.projects, { ...data, id, workspaceId, createdAt: now(), order, completionAck: false, seriesId, taskViews: data.taskViews ?? [] }],
          notifications: appendNotification(
            state.notifications,
            makeNotification(userId, workspaceId, 'project.created', 'Projeto criado', `"${data.name}" foi criado.`, { type: 'project', id }),
          ),
        }))
        fireAndForget(
          supabase.from('projects').insert({
            id,
            workspace_id: workspaceId,
            name: data.name,
            description: data.description ?? null,
            color: data.color,
            icon: data.icon ?? null,
            status: data.status,
            due_date: data.dueDate ?? null,
            member_ids: data.memberIds,
            links: data.links,
            order,
            recurrence: data.recurrence ?? null,
            series_id: seriesId ?? null,
          }),
        )
        return id
      },
      updateProject: (id, patch) => {
        const userId = useAuthStore.getState().currentUserId!
        // Liga a recorrência pela primeira vez neste projeto: essa própria id
        // vira a raiz da série (carregada em todo ciclo gerado a partir daqui).
        const existingProject = get().projects.find((p) => p.id === id)
        if (patch.recurrence && existingProject && !existingProject.seriesId) {
          patch = { ...patch, seriesId: id }
        }
        set((state) => {
          const project = state.projects.find((p) => p.id === id)
          const notifications = [...state.notifications]
          if (project && patch.memberIds) {
            const addedIds = patch.memberIds.filter((memberId) => !project.memberIds.includes(memberId))
            const selfId = getSelfMember(state.team.filter((m) => m.workspaceId === project.workspaceId))?.id
            for (const memberId of addedIds) {
              if (memberId === selfId) continue // é "Você" — não faz sentido notificar o próprio convite
              const member = state.team.find((m) => m.id === memberId)
              if (member) {
                const notification = makeNotification(
                  userId,
                  project.workspaceId,
                  'team.project_member_added',
                  'Novo membro no projeto',
                  `${member.name} foi adicionado a "${project.name}".`,
                  { type: 'project', id: project.id },
                )
                if (notification) notifications.push(notification)
              }
            }
          }
          // Só avisa "projeto atualizado" quando algo além dos membros mudou — a
          // entrada/saída de alguém já tem sua própria notificação mais específica.
          const hasNonMemberChange = Object.keys(patch).some((key) => key !== 'memberIds')
          if (project && hasNonMemberChange) {
            const displayName = patch.name ?? project.name
            const notification = makeNotification(
              userId,
              project.workspaceId,
              'project.updated',
              'Projeto atualizado',
              `"${displayName}" foi atualizado.`,
              { type: 'project', id: project.id },
            )
            if (notification) notifications.push(notification)
          }
          fireAndForget(supabase.from('projects').update(projectPatchToRow(patch)).eq('id', id))
          return {
            projects: state.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
            notifications,
          }
        })
      },
      // Vai para a lixeira (soft-delete), não é apagado de verdade — ver Etapa
      // 2 da correção #8. As tarefas do projeto vão junto (mesma RPC, mesmo
      // timestamp no banco) e voltam juntas se o projeto for restaurado; o
      // chat sobrevive intacto no banco, só fica inacessível enquanto a tela
      // do projeto não existe (não precisa ser removido do estado local: sem
      // o projeto no array `projects`, `ProjectDetailPage` já não renderiza
      // `ProjectChat` pra ele). Arquivos NÃO são afetados — o vínculo
      // (`files.project_ids`) continua intacto, pronto pra quando restaurar
      // (arquivo é many-to-many com projetos, vive numa lista central do
      // workspace independente de projeto).
      deleteProject: (id) => {
        const userId = useAuthStore.getState().currentUserId!
        set((state) => {
          const project = state.projects.find((p) => p.id === id)
          return {
            projects: state.projects.filter((p) => p.id !== id),
            tasks: state.tasks.filter((t) => t.projectId !== id),
            notifications: project
              ? appendNotification(
                  state.notifications,
                  makeNotification(userId, project.workspaceId, 'project.deleted', 'Projeto enviado para a lixeira', `"${project.name}" foi excluído.`),
                )
              : state.notifications,
          }
        })
        fireAndForget(supabase.rpc('soft_delete_project', { p_project_id: id }))
      },
      // Reordenação manual da lista — separada de updateProject porque não deve
      // gerar a notificação de "projeto atualizado" nem tocar em mais nenhum campo.
      reorderProjects: (orderedIds) => {
        set((state) => ({
          projects: state.projects.map((p) => {
            const order = orderedIds.indexOf(p.id)
            return order === -1 ? p : { ...p, order }
          }),
        }))
        orderedIds.forEach((id, order) => {
          fireAndForget(supabase.from('projects').update({ order }).eq('id', id))
        })
      },
      addChatMessage: (projectId, authorId, text) => {
        const id = uuid()
        const createdAt = now()
        set((state) => {
          return {
            chatMessages: [...state.chatMessages, { id, projectId, authorId, text, createdAt }],
          }
        })
        const workspaceId = get().projects.find((p) => p.id === projectId)?.workspaceId
        if (workspaceId) {
          fireAndForget(
            supabase.from('chat_messages').insert({ id, workspace_id: workspaceId, project_id: projectId, author_id: authorId, text, created_at: createdAt }),
          )
        }
      },
      toggleReaction: (target, emoji) => {
        const userId = useAuthStore.getState().currentUserId
        if (!userId) return
        const chatMessageId = 'chatMessageId' in target ? target.chatMessageId : null
        const taskId = 'taskId' in target ? target.taskId : null
        const commentId = 'commentId' in target ? target.commentId : null
        set((state) => {
          const workspaceId = chatMessageId
            ? state.projects.find((p) => p.id === state.chatMessages.find((m) => m.id === chatMessageId)?.projectId)?.workspaceId
            : state.tasks.find((t) => t.id === taskId)?.workspaceId
          if (!workspaceId) return state
          const existing = state.reactions.find((r) =>
            r.userId === userId
            && (chatMessageId ? r.chatMessageId === chatMessageId : r.taskId === taskId && r.commentId === commentId),
          )
          if (existing?.emoji === emoji) {
            return { reactions: state.reactions.filter((r) => r.id !== existing.id) }
          }
          if (existing) {
            return { reactions: state.reactions.map((r) =>
              r.id === existing.id ? { ...r, emoji, createdAt: now() } : r,
            ) }
          }
          return {
            reactions: [...state.reactions, {
              id: uuid(), workspaceId, chatMessageId: chatMessageId ?? undefined,
              taskId: taskId ?? undefined, commentId: commentId ?? undefined,
              userId, emoji, createdAt: now(),
            }],
          }
        })
        fireAndForget(supabase.rpc('toggle_message_reaction', {
          p_chat_message_id: chatMessageId,
          p_task_id: taskId,
          p_comment_id: commentId,
          p_emoji: emoji,
        }))
      },
      addFile: (data) => {
        const userId = useAuthStore.getState().currentUserId!
        const id = uuid()
        const createdAt = now()
        set((state) => {
          const linkedProjects = state.projects.filter((p) => data.projectIds.includes(p.id))
          let notifications = state.notifications
          for (const project of linkedProjects) {
            notifications = appendNotification(
              notifications,
              makeNotification(userId, project.workspaceId, 'project.file_added', 'Novo arquivo', `"${data.name}" foi enviado em "${project.name}".`, {
                type: 'project',
                id: project.id,
              }),
            )
          }
          return { files: [...state.files, { ...data, id, createdAt }], notifications }
        })
        fireAndForget(
          supabase.from('files').insert({
            id,
            workspace_id: data.workspaceId,
            project_ids: data.projectIds,
            task_ids: data.taskIds ?? [],
            name: data.name,
            size: data.size,
            type: data.type,
            storage_path: data.storagePath,
            uploaded_by: data.uploadedBy,
            created_at: createdAt,
          }),
        )
        return id
      },
      // Vai para a lixeira (soft-delete) — o blob no Storage é preservado até
      // a purga definitiva (30 dias), pro download continuar funcionando se
      // o arquivo for restaurado. Ver Etapa 2 da correção #8.
      removeFile: (id) => {
        const userId = useAuthStore.getState().currentUserId!
        set((state) => {
          const file = state.files.find((f) => f.id === id)
          const linkedProjects = file ? state.projects.filter((p) => file.projectIds.includes(p.id)) : []
          let notifications = state.notifications
          for (const project of linkedProjects) {
            notifications = appendNotification(
              notifications,
              makeNotification(
                userId,
                project.workspaceId,
                'project.file_removed',
                'Arquivo enviado para a lixeira',
                `"${file!.name}" foi excluído de "${project.name}".`,
                { type: 'project', id: project.id },
              ),
            )
          }
          return { files: state.files.filter((f) => f.id !== id), notifications }
        })
        fireAndForget(supabase.rpc('soft_delete_file', { p_file_id: id }))
      },
      linkFileToProject: (fileId, projectId) => {
        const userId = useAuthStore.getState().currentUserId!
        let nextIds: string[] = []
        set((state) => {
          const file = state.files.find((f) => f.id === fileId)
          const project = state.projects.find((p) => p.id === projectId)
          if (!file || !project || file.projectIds.includes(projectId)) {
            nextIds = file?.projectIds ?? []
            return state
          }
          nextIds = [...file.projectIds, projectId]
          return {
            files: state.files.map((f) => (f.id === fileId ? { ...f, projectIds: nextIds } : f)),
            notifications: appendNotification(
              state.notifications,
              makeNotification(userId, project.workspaceId, 'project.file_added', 'Novo arquivo', `"${file.name}" foi vinculado a "${project.name}".`, {
                type: 'project',
                id: project.id,
              }),
            ),
          }
        })
        fireAndForget(supabase.from('files').update({ project_ids: nextIds }).eq('id', fileId))
      },
      unlinkFileFromProject: (fileId, projectId) => {
        let nextIds: string[] = []
        set((state) => {
          const file = state.files.find((f) => f.id === fileId)
          if (!file) return state
          nextIds = file.projectIds.filter((id) => id !== projectId)
          return { files: state.files.map((f) => (f.id === fileId ? { ...f, projectIds: nextIds } : f)) }
        })
        fireAndForget(supabase.from('files').update({ project_ids: nextIds }).eq('id', fileId))
      },
      unlinkFileFromTask: (fileId, taskId) => {
        let nextIds: string[] = []
        set((state) => {
          const file = state.files.find((f) => f.id === fileId)
          if (!file) return state
          nextIds = (file.taskIds ?? []).filter((id) => id !== taskId)
          return { files: state.files.map((f) => (f.id === fileId ? { ...f, taskIds: nextIds } : f)) }
        })
        fireAndForget(supabase.from('files').update({ task_ids: nextIds }).eq('id', fileId))
      },
      linkFileToTask: (fileId, taskId) => {
        let nextIds: string[] = []
        set((state) => {
          const file = state.files.find((f) => f.id === fileId)
          if (!file || (file.taskIds ?? []).includes(taskId)) return state
          nextIds = [...(file.taskIds ?? []), taskId]
          return { files: state.files.map((f) => (f.id === fileId ? { ...f, taskIds: nextIds } : f)) }
        })
        fireAndForget(supabase.from('files').update({ task_ids: nextIds }).eq('id', fileId))
      },

      addTask: (data) => {
        const id = uuid()
        const workspaceId = get().currentWorkspaceId
        const userId = useAuthStore.getState().currentUserId!
        // Escopo da ordem é o projeto (ou o workspace, para avulsas) — mesmo
        // agrupamento usado na sheet de reordenar.
        const order =
          Math.max(-1, ...get().tasks.filter((t) => (t.projectId ?? t.workspaceId) === (data.projectId ?? workspaceId)).map((t) => t.order)) + 1
        const task: Task = {
          id,
          workspaceId,
          title: data.title,
          description: data.description,
          status: data.status ?? 'todo',
          priority: data.priority ?? 'medium',
          projectId: data.projectId,
          startDate: data.startDate,
          dueDate: data.dueDate,
          dueTime: data.dueDate ? data.dueTime : undefined,
          durationMinutes: data.dueDate && data.dueTime ? data.durationMinutes : undefined,
          reminderMinutes: data.dueDate && data.dueTime ? data.reminderMinutes : undefined,
          assigneeIds: data.assigneeIds ?? [],
          subtasks: data.subtasks ?? [],
          tables: data.tables ?? [],
          comments: data.comments ?? [],
          links: data.links ?? [],
          createdAt: now(),
          updatedAt: now(),
          order,
          recurrence: data.recurrence,
          // A própria id vira a raiz da série na primeira vez que a
          // recorrência é ligada — carregado adiante em todo ciclo gerado.
          seriesId: data.recurrence ? id : undefined,
        }
        set((state) => {
          const selfId = getSelfMember(state.team.filter((m) => m.workspaceId === workspaceId))?.id
          let notifications = state.notifications
          for (const memberId of task.assigneeIds) {
            if (memberId === selfId) {
              notifications = appendNotification(
                notifications,
                makeNotification(userId, workspaceId, 'task.created', 'Tarefa criada', `"${task.title}" foi criada e atribuída a você.`, {
                  type: 'task',
                  id: task.id,
                }),
              )
              continue
            }
            const member = state.team.find((m) => m.id === memberId)
            if (member) {
              notifications = appendNotification(
                notifications,
                makeNotification(userId, workspaceId, 'task.assigned', 'Tarefa delegada', `"${task.title}" foi delegada para ${member.name}.`, {
                  type: 'task',
                  id: task.id,
                }),
              )
            }
          }
          return {
            tasks: [...state.tasks, task],
            notifications,
          }
        })
        fireAndForget(
          supabase.from('tasks').insert({
            id,
            workspace_id: workspaceId,
            title: task.title,
            description: task.description ?? null,
            status: task.status,
            priority: task.priority,
            project_id: task.projectId ?? null,
            start_date: task.startDate ?? null,
        due_date: task.dueDate ?? null,
            due_time: task.dueTime ?? null,
            duration_minutes: task.durationMinutes ?? null,
            reminder_minutes: task.reminderMinutes ?? null,
            assignee_ids: task.assigneeIds,
            subtasks: task.subtasks,
            tables: task.tables ?? [],
            comments: task.comments,
            links: task.links,
            order: task.order,
            recurrence: task.recurrence ?? null,
            series_id: task.seriesId ?? null,
          }),
        )
        if (task.status !== 'done') reactivateProjectForPendingTask(get, task.projectId)
        return id
      },
      updateTask: (id, patch) => {
        const userId = useAuthStore.getState().currentUserId!
        const taskBeforePatch = get().tasks.find((t) => t.id === id)
        // Ao ligar uma regra própria, inicia uma série independente, inclusive
        // se esta tarefa foi criada por um ciclo recorrente do projeto.
        if (patch.recurrence && taskBeforePatch && !taskBeforePatch.recurrence) {
          patch = { ...patch, seriesId: id }
        }
        const updatedAt = stampTaskWrite(id)
        set((state) => {
          const existing = state.tasks.find((t) => t.id === id)
          const notifications = [...state.notifications]
          if (existing && patch.assigneeIds) {
            const selfId = getSelfMember(state.team.filter((m) => m.workspaceId === existing.workspaceId))?.id
            const newlyAssignedIds = patch.assigneeIds.filter((memberId) => !existing.assigneeIds.includes(memberId))
            for (const memberId of newlyAssignedIds) {
              if (memberId === selfId) continue // "Você" já sabe que se atribuiu a tarefa
              const member = state.team.find((m) => m.id === memberId)
              if (member) {
                const notification = makeNotification(
                  userId,
                  existing.workspaceId,
                  'task.assigned',
                  'Tarefa delegada',
                  `"${existing.title}" foi delegada para ${member.name}.`,
                  { type: 'task', id: existing.id },
                )
                if (notification) notifications.push(notification)
              }
            }
          }
          return {
            tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt } : t)),
            notifications,
          }
        })
        fireAndForget(supabase.from('tasks').update({ ...taskPatchToRow(patch), updated_at: updatedAt }).eq('id', id))
        const resultingStatus = patch.status ?? taskBeforePatch?.status
        const resultingProjectId = patch.projectId ?? taskBeforePatch?.projectId
        if (resultingStatus !== 'done') {
          reactivateProjectForPendingTask(get, resultingProjectId)
        } else if (taskBeforePatch?.status !== 'done' && patch.status === 'done') {
          maybeAutoCompleteProject(get, taskBeforePatch?.projectId)
        }
      },
      setProjectTaskViews: (projectId, views) => {
        set((state) => ({ projects: state.projects.map((p) => (p.id === projectId ? { ...p, taskViews: views } : p)) }))
        fireAndForget(supabase.from('projects').update({ task_views: views }).eq('id', projectId))
      },
      setProjectAllTasksSort: (projectId, sort) => {
        set((state) => ({ projects: state.projects.map((p) => (p.id === projectId ? { ...p, allTasksSort: sort } : p)) }))
        fireAndForget(supabase.from('projects').update({ all_tasks_sort: sort }).eq('id', projectId))
      },
      // Vai para a lixeira (soft-delete) — ver Etapa 2 da correção #8.
      deleteTask: (id) => {
        set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) }))
        fireAndForget(supabase.rpc('soft_delete_task', { p_task_id: id }))
      },
      reorderTasks: (orderedIds) => {
        set((state) => ({
          tasks: state.tasks.map((t) => {
            const order = orderedIds.indexOf(t.id)
            return order === -1 ? t : { ...t, order }
          }),
        }))
        orderedIds.forEach((id, order) => {
          fireAndForget(supabase.from('tasks').update({ order }).eq('id', id))
        })
      },
      toggleTaskStatus: (id) => {
        const task = get().tasks.find((t) => t.id === id)
        if (task) get().setTaskCompletion(id, task.status === 'done' ? 'pending' : 'done')
      },
      setTaskCompletion: (id, state) => {
        const task = get().tasks.find((t) => t.id === id)
        if (!task) return
        const userId = useAuthStore.getState().currentUserId!
        // Não cumprida (X) continua `status: 'done'` e só liga `notFulfilled`:
        // para o resto do app (stats, % do projeto) a tarefa está encerrada.
        // O clique simples nunca passa pelo X, então ir direto ao X não
        // conclui a tarefa no meio do caminho (nem paga XP no modo game).
        const status: TaskStatus = state === 'pending' ? 'todo' : 'done'
        const notFulfilled = state === 'not_fulfilled'
        if (state === completionState(task)) return
        const becomingDone = task.status !== 'done' && status === 'done'
        const reopening = task.status === 'done' && status !== 'done'
        const completedAt = status === 'done' ? (becomingDone ? now() : task.completedAt) : undefined
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, status, notFulfilled, completedAt, updatedAt: now() } : t)),
          notifications: becomingDone && !notFulfilled
            ? appendNotification(
                state.notifications,
                makeNotification(userId, task.workspaceId, 'task.completed', 'Tarefa concluída', `"${task.title}" foi concluída.`, {
                  type: 'task',
                  id: task.id,
                }),
              )
            : state.notifications,
        }))
        fireAndForget(
          supabase
            .from('tasks')
            .update({ status, not_fulfilled: notFulfilled, completed_at: completedAt ?? null, updated_at: now() })
            .eq('id', id),
        )
        if (reopening) {
          reactivateProjectForPendingTask(get, task.projectId)
        } else if (becomingDone) {
          maybeAutoCompleteProject(get, task.projectId)
        }
      },
      // Lixeira (Etapa 2 da correção #8) — ver comentário na interface.
      fetchTrash: async () => {
        const workspaceId = get().currentWorkspaceId
        if (!workspaceId) return
        set({ trashLoading: true })
        const [{ data: projectRows }, { data: taskRows }, { data: fileRows }] = await Promise.all([
          supabase.from('projects').select('*').eq('workspace_id', workspaceId).not('deleted_at', 'is', null),
          supabase.from('tasks').select('*').eq('workspace_id', workspaceId).not('deleted_at', 'is', null),
          supabase.from('files').select('*').eq('workspace_id', workspaceId).not('deleted_at', 'is', null),
        ])
        set({
          trash: {
            projects: (projectRows ?? []).map((r) => mapProject(r as ProjectRow)),
            tasks: (taskRows ?? []).map((r) => mapTask(r as TaskRow)),
            files: (fileRows ?? []).map((r) => mapProjectFile(r as ProjectFileRow)),
          },
          trashLoading: false,
        })
      },
      restoreProject: async (id) => {
        const { error } = await supabase.rpc('restore_project', { p_project_id: id })
        if (error) return { ok: false, error: 'Não foi possível restaurar o projeto.' }
        // A RPC também restaura, em cascata, as tarefas apagadas junto — busca
        // de novo o estado real (projeto + suas tarefas ativas) em vez de
        // tentar reconstruir isso a partir do que a lixeira tinha em cache.
        const [{ data: projectRow }, { data: taskRows }] = await Promise.all([
          supabase.from('projects').select('*').eq('id', id).single(),
          supabase.from('tasks').select('*').eq('project_id', id).is('deleted_at', null),
        ])
        const restoredTasks = (taskRows ?? []).map((r) => mapTask(r as TaskRow))
        const restoredTaskIds = new Set(restoredTasks.map((t) => t.id))
        set((state) => ({
          projects: projectRow ? [...state.projects, mapProject(projectRow as ProjectRow)] : state.projects,
          tasks: [...state.tasks.filter((t) => !restoredTaskIds.has(t.id)), ...restoredTasks],
          trash: {
            ...state.trash,
            projects: state.trash.projects.filter((p) => p.id !== id),
            tasks: state.trash.tasks.filter((t) => !restoredTaskIds.has(t.id)),
          },
        }))
        return { ok: true }
      },
      restoreTask: async (id) => {
        const { error } = await supabase.rpc('restore_task', { p_task_id: id })
        if (error) return { ok: false, error: 'Não foi possível restaurar a tarefa.' }
        const { data } = await supabase.from('tasks').select('*').eq('id', id).single()
        if (data) {
          const task = mapTask(data as TaskRow)
          set((state) => ({
            tasks: [...state.tasks, task],
            trash: { ...state.trash, tasks: state.trash.tasks.filter((t) => t.id !== id) },
          }))
        }
        return { ok: true }
      },
      restoreFile: async (id) => {
        const { error } = await supabase.rpc('restore_file', { p_file_id: id })
        if (error) return { ok: false, error: 'Não foi possível restaurar o arquivo.' }
        const { data } = await supabase.from('files').select('*').eq('id', id).single()
        if (data) {
          const file = mapProjectFile(data as ProjectFileRow)
          set((state) => ({
            files: [...state.files, file],
            trash: { ...state.trash, files: state.trash.files.filter((f) => f.id !== id) },
          }))
        }
        return { ok: true }
      },
      setTaskStatus: (id, status) => {
        const task = get().tasks.find((t) => t.id === id)
        const userId = useAuthStore.getState().currentUserId!
        const becomingDone = !!task && task.status !== 'done' && status === 'done'
        const completedAt = status === 'done' ? now() : undefined
        // Vem do Kanban (arrastar entre colunas), que não tem o conceito de
        // X de "não cumprida" — toda entrada em `done` por aqui é sempre o
        // check verde, mesmo que a tarefa tivesse ficado marcada com X antes.
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, status, notFulfilled: false, completedAt, updatedAt: now() } : t)),
          notifications:
            becomingDone && task
              ? appendNotification(
                  state.notifications,
                  makeNotification(userId, task.workspaceId, 'task.completed', 'Tarefa concluída', `"${task.title}" foi concluída.`, {
                    type: 'task',
                    id: task.id,
                  }),
                )
              : state.notifications,
        }))
        fireAndForget(
          supabase.from('tasks').update({ status, not_fulfilled: false, completed_at: completedAt ?? null, updated_at: now() }).eq('id', id),
        )
        if (task?.status === 'done' && status !== 'done') {
          reactivateProjectForPendingTask(get, task.projectId)
        } else if (becomingDone) {
          maybeAutoCompleteProject(get, task?.projectId)
        }
      },
      // As mutações de subtasks/comments abaixo continuam otimistas (o `set`
      // local não muda), mas a escrita no banco passou de um `update` que
      // sobrescrevia a coluna inteira com o array calculado A PARTIR DO
      // ESTADO LOCAL — potencialmente desatualizado — para uma RPC que
      // recalcula o array dentro do próprio banco, a partir do que está
      // gravado no momento exato da escrita (com `select ... for update`
      // travando a linha). Isso fecha a corrida: dois membros editando a
      // mesma tarefa ao mesmo tempo não fazem mais o último a escrever
      // apagar o que o outro tinha acabado de salvar (ver
      // 20260910070000_atomic_subtask_comment_writes.sql).
      addSubtask: (taskId, title) => {
        const subtaskId = uuid()
        let nextSubtasks: Subtask[] = []
        let nextStatus: TaskStatus | undefined
        set((state) => ({
          tasks: state.tasks.map((t) => {
            if (t.id !== taskId) return t
            nextSubtasks = [...t.subtasks, { id: subtaskId, title, done: false }]
            nextStatus = deriveStatusFromSubtasks(t.status, nextSubtasks)
            return { ...t, subtasks: nextSubtasks, status: nextStatus, updatedAt: now() }
          }),
        }))
        fireAndForget(supabase.rpc('task_add_subtask', { p_task_id: taskId, p_subtask_id: subtaskId, p_title: title }))
      },
      editSubtask: (taskId, subtaskId, title) => {
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id !== taskId ? t : { ...t, subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, title } : s)), updatedAt: now() },
          ),
        }))
        fireAndForget(supabase.rpc('task_edit_subtask', { p_task_id: taskId, p_subtask_id: subtaskId, p_title: title }))
      },
      // Mesma regra da tarefa (ver toggleTaskStatus): o clique alterna entre
      // vazio e cumprida; o X (`done` continua `true`, `notFulfilled` liga)
      // só vem do menu. `done` é o único campo que conta para o progresso da
      // tarefa (contador na TaskRow, `derive_task_status`).
      toggleSubtask: (taskId, subtaskId) => {
        const subtask = get().tasks.find((t) => t.id === taskId)?.subtasks.find((s) => s.id === subtaskId)
        if (subtask) get().setSubtaskCompletion(taskId, subtaskId, subtask.done ? 'pending' : 'done')
      },
      setSubtaskCompletion: (taskId, subtaskId, state) => {
        set((state_) => ({
          tasks: state_.tasks.map((t) => {
            if (t.id !== taskId) return t
            const nextSubtasks = t.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: state !== 'pending', notFulfilled: state === 'not_fulfilled' } : s))
            return { ...t, subtasks: nextSubtasks, status: deriveStatusFromSubtasks(t.status, nextSubtasks), updatedAt: now() }
          }),
        }))
        fireAndForget(supabase.rpc('task_set_subtask', { p_task_id: taskId, p_subtask_id: subtaskId, p_state: state }))
      },
      removeSubtask: (taskId, subtaskId) => {
        set((state) => ({
          tasks: state.tasks.map((t) => {
            if (t.id !== taskId) return t
            const nextSubtasks = t.subtasks.filter((s) => s.id !== subtaskId)
            return { ...t, subtasks: nextSubtasks, status: deriveStatusFromSubtasks(t.status, nextSubtasks), updatedAt: now() }
          }),
        }))
        fireAndForget(supabase.rpc('task_remove_subtask', { p_task_id: taskId, p_subtask_id: subtaskId }))
      },
      reorderSubtasks: (taskId, orderedIds) => {
        set((state) => ({
          tasks: state.tasks.map((t) => {
            if (t.id !== taskId) return t
            const byId = new Map(t.subtasks.map((s) => [s.id, s]))
            const nextSubtasks = orderedIds.map((id) => byId.get(id)).filter((s): s is Subtask => s !== undefined)
            return { ...t, subtasks: nextSubtasks, updatedAt: now() }
          }),
        }))
        fireAndForget(supabase.rpc('task_reorder_subtasks', { p_task_id: taskId, p_ordered_ids: orderedIds }))
      },
      addComment: (taskId, authorId, text) => {
        const userId = useAuthStore.getState().currentUserId!
        const commentId = uuid()
        const createdAt = now()
        set((state) => {
          return {
            tasks: state.tasks.map((t) =>
              t.id !== taskId ? t : { ...t, comments: [...t.comments, { id: commentId, authorId, text, createdAt }], updatedAt: now() },
            ),
          }
        })
        publishTaskComment({ userId, taskId, comment: { id: commentId, authorId, text, createdAt } })
        fireAndForget(
          supabase.rpc('task_add_comment', {
            p_task_id: taskId,
            p_comment_id: commentId,
            p_author_id: authorId,
            p_text: text,
            p_created_at: createdAt,
          }),
        )
      },

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }))
        fireAndForget(supabase.from('notifications').update({ read: true }).eq('id', id))
      },
      markNotificationUnread: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: false } : n)),
        }))
        fireAndForget(supabase.from('notifications').update({ read: false }).eq('id', id))
      },
      deleteNotification: (id) => {
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        }))
        fireAndForget(supabase.from('notifications').delete().eq('id', id))
      },
      // Marca como lidas só as notificações que a aba de Notificações
      // realmente mostra: as da workspace ativa, mais as sem workspace (são de
      // conta, ex. convite de contato aceito). Precisa espelhar exatamente o
      // filtro de useCurrentWorkspaceNotifications — senão o botão "marcar
      // tudo como lido" mexe em itens que o usuário nem está vendo (ou deixa
      // de marcar algo que está na tela), o que parece bug de um jeito ou de
      // outro.
      markAllNotificationsRead: () => {
        const workspaceId = get().currentWorkspaceId
        const isInScope = (n: Notification) => !n.read && isNotificationInWorkspaceScope(n, workspaceId)
        const ids = get().notifications.filter(isInScope).map((n) => n.id)
        set((state) => ({
          notifications: state.notifications.map((n) => (isInScope(n) ? { ...n, read: true } : n)),
        }))
        if (ids.length > 0) fireAndForget(supabase.from('notifications').update({ read: true }).in('id', ids))
      },
      // Mesmo escopo de markAllNotificationsRead (workspace ativa + sem
      // workspace) — exclui direto, sem diálogo de confirmação.
      deleteAllNotifications: () => {
        const workspaceId = get().currentWorkspaceId
        const isInScope = (n: Notification) => isNotificationInWorkspaceScope(n, workspaceId)
        const ids = get().notifications.filter(isInScope).map((n) => n.id)
        if (ids.length === 0) return
        set((state) => ({ notifications: state.notifications.filter((n) => !isInScope(n)) }))
        fireAndForget(supabase.from('notifications').delete().in('id', ids))
      },
      addNotification: (event, title, body, workspaceId) => {
        const userId = useAuthStore.getState().currentUserId!
        set((state) => ({
          notifications: appendNotification(state.notifications, makeNotification(userId, workspaceId, event, title, body)),
        }))
      },

      setLayout: (layout) => {
        const workspaceId = get().currentWorkspaceId
        const viewport = getDashboardViewport()
        set((state) => ({
          layouts: {
            ...state.layouts,
            [workspaceId]: { ...state.layouts[workspaceId], [viewport]: layout },
          },
        }))
        const userId = useAuthStore.getState().currentUserId
        if (userId && workspaceId) persistLayout(userId, workspaceId, viewport, layout)
      },
      resetLayout: () => {
        const workspaceId = get().currentWorkspaceId
        const viewport = getDashboardViewport()
        const layout = defaultLayout()
        set((state) => ({
          layouts: {
            ...state.layouts,
            [workspaceId]: { ...state.layouts[workspaceId], [viewport]: layout },
          },
        }))
        const userId = useAuthStore.getState().currentUserId
        if (userId && workspaceId) persistLayout(userId, workspaceId, viewport, layout)
      },
      toggleWidgetVisible: (widgetId) => {
        const workspaceId = get().currentWorkspaceId
        const viewport = getDashboardViewport()
        const current = get().layouts[workspaceId]?.[viewport] ?? defaultLayout()
        const layout = {
          widgets: current.widgets.map((w) => (w.id === widgetId ? { ...w, visible: !w.visible } : w)),
        }
        set((state) => ({
          layouts: {
            ...state.layouts,
            [workspaceId]: { ...state.layouts[workspaceId], [viewport]: layout },
          },
        }))
        const userId = useAuthStore.getState().currentUserId
        if (userId && workspaceId) persistLayout(userId, workspaceId, viewport, layout)
      },
      resizeWidget: (widgetId, size) => {
        const workspaceId = get().currentWorkspaceId
        const viewport = getDashboardViewport()
        const current = get().layouts[workspaceId]?.[viewport] ?? defaultLayout()
        const layout = { widgets: current.widgets.map((w) => (w.id === widgetId ? { ...w, size } : w)) }
        set((state) => ({
          layouts: {
            ...state.layouts,
            [workspaceId]: { ...state.layouts[workspaceId], [viewport]: layout },
          },
        }))
        const userId = useAuthStore.getState().currentUserId
        if (userId && workspaceId) persistLayout(userId, workspaceId, viewport, layout)
      },
      reorderWidgets: (orderedIds) => {
        const workspaceId = get().currentWorkspaceId
        const viewport = getDashboardViewport()
        const current = get().layouts[workspaceId]?.[viewport] ?? defaultLayout()
        const layout = {
          widgets: orderedIds
            .map((id, index) => {
              const widget = current.widgets.find((w) => w.id === id)
              return widget ? { ...widget, order: index } : undefined
            })
            .filter((w): w is NonNullable<typeof w> => Boolean(w)),
        }
        set((state) => ({
          layouts: {
            ...state.layouts,
            [workspaceId]: { ...state.layouts[workspaceId], [viewport]: layout },
          },
        }))
        const userId = useAuthStore.getState().currentUserId
        if (userId && workspaceId) persistLayout(userId, workspaceId, viewport, layout)
      },
    }),
    {
      name: 'taskez-data',
      // Só o que é genuinamente local (não colaborativo) é persistido — o resto
      // (workspaces, equipe, projetos, tarefas, chat, arquivos, notificações) já
      // vive no Supabase e é recarregado via `seedIfEmpty()` a cada sessão.
      // currentWorkspaceId também é local: lembra a última workspace aberta
      // entre sessões; seedIfEmpty() valida se ela ainda existe ao recarregar.
      partialize: (state) => ({
        profileSizeMigrated: state.profileSizeMigrated,
        layouts: state.layouts,
        currentWorkspaceId: state.currentWorkspaceId,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        state.layouts = Object.fromEntries(
          Object.entries(state.layouts).map(([workspaceId, storedLayouts]) => {
            // Converte o formato antigo (um layout por workspace) para os dois
            // viewports, preservando a organização existente em ambos.
            if ('widgets' in storedLayouts) {
              const layout = normalizeLayout(storedLayouts as unknown as DashboardLayout)
              return [workspaceId, { mobile: layout, desktop: layout }]
            }
            return [
              workspaceId,
              Object.fromEntries(
                Object.entries(storedLayouts).map(([viewport, layout]) => [viewport, normalizeLayout(layout)]),
              ),
            ]
          }),
        )
      },
    },
  ),
)

// As ~50 escritas "fire-and-forget" deste arquivo (otimistas, já refletidas no
// estado local antes de chamar o banco) engoliam qualquer erro silenciosamente
// — RLS negada, constraint violada, rede caída: o usuário via a mudança
// aplicada na tela e fechava o app sem saber que ela nunca chegou ao banco.
// `fireAndForget` agora loga todo erro real (ver lib/supabase.ts) e chama
// este handler para também avisar visualmente, sem precisar tornar cada uma
// das ~50 chamadas async só para checar `{ error }` individualmente.
// A RPC de comentários atualiza um JSON dentro de `tasks`. O Realtime continua
// responsável por outros dispositivos, enquanto este canal deixa a atualização
// imediata entre abas do mesmo navegador, como já ocorre visualmente no chat.
subscribeTaskComments(({ userId, taskId, comment }) => {
  if (useAuthStore.getState().currentUserId !== userId) return
  useDataStore.setState((state) => ({
    tasks: state.tasks.map((task) => {
      if (task.id !== taskId || task.comments.some((item) => item.id === comment.id)) return task
      return { ...task, comments: [...task.comments, comment], updatedAt: comment.createdAt }
    }),
  }))
})

// Falhas de rede não chegam aqui: viram pendências (writeQueue) e são
// reenviadas quando a conexão volta. Aqui só chegam erros do banco, que não se
// resolvem tentando de novo.
setFireAndForgetErrorHandler((error) => {
  if (!useAuthStore.getState().currentUserId) return
  useDataStore.getState().addNotification('system.alert', 'Uma alteração não foi salva', describeWriteError(error))
})
setWriteQueueUser(() => useAuthStore.getState().currentUserId)
// Atenção: authStore e dataStore se importam mutuamente. No build de produção
// o authStore ainda não existe quando este módulo roda — nada aqui no nível do
// módulo pode USAR useAuthStore direto (só dentro de funções chamadas depois).
// O reenvio das pendências ao entrar na conta fica no próprio authStore.

// Hooks derivados: filtram pelo workspace atual no corpo do hook (não dentro do
// seletor do zustand) para não recriar array a cada notificação de store e cair no
// loop de re-render que um `.filter()` direto no seletor causaria.
export function useWorkspaceProjects() {
  const projects = useDataStore((s) => s.projects)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  return projects.filter((p) => p.workspaceId === currentWorkspaceId).sort((a, b) => a.order - b.order)
}

export function useWorkspaceTasks() {
  const tasks = useDataStore((s) => s.tasks)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  return tasks.filter((t) => t.workspaceId === currentWorkspaceId)
}

export function useWorkspaceTeam() {
  const team = useDataStore((s) => s.team)
  const tasks = useDataStore((s) => s.tasks)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  const members = team.filter((m) => m.workspaceId === currentWorkspaceId)
  const activeTasks = tasks.filter((t) => t.workspaceId === currentWorkspaceId && t.status !== 'done')
  const totalActive = activeTasks.length
  return members.map((m) => ({
    ...m,
    workload: totalActive === 0 ? 0 : Math.round((activeTasks.filter((t) => t.assigneeIds.includes(m.id)).length / totalActive) * 100),
  }))
}

export function useWorkspaceFiles() {
  const files = useDataStore((s) => s.files)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  return files.filter((f) => f.workspaceId === currentWorkspaceId)
}

// Fallback para workspace sem layout salvo ainda — precisa ser uma referência
// estável (calculada uma única vez), e não `defaultLayout()` chamado direto no
// hook: isso criaria um objeto novo a cada render e quebraria qualquer efeito
// que dependa do valor de `layout` (loop de reset em CustomizeDashboardSheet).
const FALLBACK_LAYOUT = defaultLayout()

// Layout do painel modular da workspace atual — cada workspace tem sua própria
// configuração de widgets (não compartilhada com as demais).
export function useWorkspaceLayout(): DashboardLayout {
  const layouts = useDataStore((s) => s.layouts)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  const viewport = useDashboardViewport()
  return layouts[currentWorkspaceId]?.[viewport] ?? FALLBACK_LAYOUT
}

// Notificações relevantes pra workspace ativa: as que pertencem a ela, mais as
// que não têm workspace (ex.: convite de contato aceito) — essas são de conta,
// não de workspace, e por isso aparecem independentemente de qual está ativa.
// O filtro é feito aqui fora, no corpo do hook (não dentro do seletor do
// zustand), pra não criar um array novo a cada notificação da store.
export function useCurrentWorkspaceNotifications() {
  const notifications = useDataStore((s) => s.notifications)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  return notifications.filter((n) => !n.workspaceId || n.workspaceId === currentWorkspaceId)
}

export function useCurrentWorkspace() {
  const workspaces = useDataStore((s) => s.workspaces)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  return workspaces.find((w) => w.id === currentWorkspaceId)
}
