export type Priority = 'low' | 'medium' | 'high' | 'urgent'

export type TaskStatus = 'todo' | 'in_progress' | 'done'
// Os três estados do círculo de conclusão (tarefa ou subtarefa).
export type CompletionState = 'pending' | 'done' | 'not_fulfilled'

export type ProjectStatus = 'active' | 'completed' | 'archived'

export interface Subtask {
  id: string
  title: string
  done: boolean
  // Mesmo sub-estado visual de `Task.notFulfilled`, aplicado à subtarefa: só
  // importa quando `done` é `true` (check verde vs. X vermelho). `done`
  // continua sendo o único campo que conta para o progresso da tarefa.
  notFulfilled?: boolean
}

export interface Comment {
  id: string
  authorId: string
  text: string
  createdAt: string
}

// Tipo de valor de uma coluna de tabela. Colunas antigas, sem `type`, são texto.
export type TableColumnType = 'text' | 'number' | 'usd' | 'brl' | 'select' | 'multiSelect' | 'date' | 'person' | 'files' | 'checkbox' | 'link'

// Opção de uma coluna select/multi-select; `color` é uma cor escolhida pelo usuário.
export interface TableSelectOption {
  id: string
  name: string
  color: string
}

export interface TableColumn {
  id: string
  title: string
  type?: TableColumnType
  options?: TableSelectOption[]
  // Largura em px escolhida ao arrastar a borda do cabeçalho.
  width?: number
  // Cálculo mostrado no rodapé da coluna (ver src/lib/tableCalc.ts).
  calc?: TableCalc
  // Checkbox: no próximo ciclo de uma recorrência, 'clear' traz as linhas
  // desmarcadas; sem valor (ou 'keep'), copia os valores do ciclo anterior.
  recurrence?: 'keep' | 'clear'
}

export type TableCalc =
  | 'countAll' | 'countValues' | 'countUnique' | 'countEmpty' | 'countNotEmpty' | 'percentEmpty' | 'percentNotEmpty'
  | 'sum' | 'average' | 'median' | 'min' | 'max' | 'range'
  | 'earliest' | 'latest' | 'dateRange'
  | 'checked' | 'failed' | 'unchecked' | 'percentChecked' | 'percentFailed' | 'percentUnchecked'

// Valor de uma célula, conforme o tipo da coluna:
// texto e link: o texto; número, dólar e real: o número em formato canônico ("1234.5");
// select: id da opção; multi-select, pessoa e arquivos: lista de ids;
// data: "AAAA-MM-DD"; checkbox: '' (vazio), 'done' (concluído) ou 'failed' (não cumprido).
export type TableCellValue = string | string[]

export interface TaskTable {
  id: string
  title?: string
  // Quebrar texto nas células: crescem na vertical em vez de cortar o conteúdo.
  wrap?: boolean
  // Ordenação ativa: toda alteração na tabela reordena as linhas por ela.
  // Arrastar ou mover uma linha à mão desliga a ordenação.
  sort?: { columnId: string; direction: 'asc' | 'desc' }
  columns: TableColumn[]
  rows: { id: string; cells: Record<string, TableCellValue> }[]
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly'

export interface RecurrenceRule {
  frequency: RecurrenceFrequency
  // 'weekly': dias da semana em que um novo ciclo nasce (0=domingo..6=sábado).
  weekdays?: number[]
  // 'monthly': dia do mês em que um novo ciclo nasce (1-31, clampado no
  // último dia em meses mais curtos).
  dayOfMonth?: number
  // Data (ISO) a partir da qual a série para de gerar novos ciclos.
  endDate?: string
  // Ocorrências puladas: chave ("YYYY-MM-DD") do dia em que o ciclo nasceria.
  skip?: string[]
  // Valores dos próximos ciclos quando a ocorrência atual foi editada com
  // "só esta" — sem isso, os próximos ciclos copiam a tarefa atual.
  template?: RecurrenceTemplate
}

export interface RecurrenceTemplate {
  title: string
  description?: string
  priority: Priority
  assigneeIds: string[]
  subtaskTitles: string[]
  links: string[]
  dueTime?: string
  durationMinutes?: number
  reminderMinutes?: number
  // Dias entre o nascimento do ciclo e o prazo (ver offsetDays).
  dueOffset?: number
  // Mesmo cálculo, para a data de início.
  startOffset?: number
}

export interface Task {
  id: string
  workspaceId: string
  title: string
  description?: string
  status: TaskStatus
  // Sub-estado visual de `status === 'done'`: alternado pelo terceiro clique
  // no círculo de conclusão (ver TaskRow/TaskDetailPage). `false`/ausente
  // mostra o check verde de "cumprida"; `true` mostra o X vermelho de
  // "concluída sem cumprir". É só visual — nenhuma lógica de conclusão de
  // tarefa/projeto olha para este campo, só para `status`.
  notFulfilled?: boolean
  priority: Priority
  projectId?: string
  // Dia de início (mesmo formato de `dueDate`). Nunca depois do prazo.
  startDate?: string
  dueDate?: string
  // Horário opcional do prazo, "HH:MM" (24h). Sem ele, a tarefa é "de dia inteiro".
  dueTime?: string
  // Duração a partir de dueTime (o término é dueTime + duração).
  durationMinutes?: number
  // Lembrete por push N minutos antes de dueTime (0 = no horário).
  reminderMinutes?: number
  assigneeIds: string[]
  subtasks: Subtask[]
  tables?: TaskTable[]
  comments: Comment[]
  links: string[]
  createdAt: string
  updatedAt: string
  completedAt?: string
  // Ordem manual dentro do projeto (ou da lista de avulsas do workspace,
  // quando sem projeto) — definida na sheet de reordenar.
  order: number
  // Regra própria, com ou sem projeto. Quando presente, a tarefa segue esta
  // cadência em vez de ser copiada pela recorrência do projeto.
  recurrence?: RecurrenceRule
  // Identifica a série de ciclos gerados a partir desta tarefa/projeto — só a
  // store mexe nisto, nunca é exposto na UI.
  seriesId?: string
  // Presentes só nos itens carregados pela tela de Lixeira — a lista normal
  // de tarefas do workspace já vem filtrada (deleted_at is null) e nunca tem
  // esses campos preenchidos.
  deletedAt?: string
  deletedBy?: string
}

// Visualização salva da aba Tarefas do projeto (ver src/lib/taskViews.ts).
export type TaskViewDue = 'any' | 'overdue' | 'today' | 'week' | 'none'
export type TaskViewSortField = 'manual' | 'dueDate' | 'priority' | 'title' | 'createdAt' | 'status'

export interface TaskView {
  id: string
  name: string
  filters: {
    // Vazio = sem filtro.
    statuses: TaskStatus[]
    priorities: Priority[]
    assigneeIds: string[]
    due: TaskViewDue
  }
  sort: TaskViewSort
  // Abre nela ao entrar na aba Tarefas do projeto. Nenhuma marcada = "Todas".
  isDefault?: boolean
}

export interface TaskViewSort {
  // 'manual' só aparece em visualizações antigas e é lido como o padrão.
  field: TaskViewSortField
  direction: 'asc' | 'desc'
}

export interface Project {
  id: string
  workspaceId: string
  name: string
  description?: string
  color: string
  icon?: string
  status: ProjectStatus
  dueDate?: string
  memberIds: string[]
  links: string[]
  createdAt: string
  order: number
  completionAck: boolean
  recurrence?: RecurrenceRule
  seriesId?: string
  // Visualizações salvas da aba Tarefas, na ordem das abas.
  taskViews: TaskView[]
  // Ordenação da visualização "Todas" (sem valor = prazo, crescente).
  allTasksSort?: TaskViewSort
  // Ver comentário equivalente em Task — só preenchidos na tela de Lixeira.
  deletedAt?: string
  deletedBy?: string
}

export interface TeamMember {
  id: string
  workspaceId: string
  name: string
  role: string
  avatarColor: string
  avatarUrl?: string
  status: 'online' | 'away' | 'offline'
  workload: number
  // Marca a entrada que representa o usuário real logado (não os colegas fictícios)
  // dentro do roster daquele workspace — evita depender de um id fixo tipo 'team-1',
  // que deixou de ser único quando cada workspace passou a ter seu próprio roster.
  isSelf?: boolean
  // Presente quando este membro veio de um contato aceito (conta real do sistema),
  // referenciando o User correspondente — distingue de colegas fictícios de seed.
  linkedUserId?: string
}

export interface Contact {
  id: string
  fromUserId: string
  toUserId: string
  status: 'pending' | 'accepted'
  createdAt: string
}

export interface Workspace {
  id: string
  name: string
  color: string
  defaultAssigneeId?: string
  createdAt: string
}

export interface ChatMessage {
  id: string
  projectId: string
  // null quando o autor já foi removido da equipe — a mensagem sobrevive
  // (chat_messages.author_id ... on delete set null), só perde o vínculo.
  authorId: string | null
  text: string
  createdAt: string
}

export interface MessageReaction {
  id: string
  workspaceId: string
  chatMessageId?: string
  taskId?: string
  commentId?: string
  userId: string
  emoji: string
  createdAt: string
}

export interface ProjectFile {
  id: string
  workspaceId: string
  projectIds: string[]
  taskIds?: string[]
  name: string
  size: number
  type: string
  storagePath: string
  // undefined quando quem enviou apagou a própria conta (files.uploaded_by
  // ... on delete set null) — o arquivo sobrevive, só perde a atribuição.
  uploadedBy?: string
  createdAt: string
  // Ver comentário equivalente em Task — só preenchidos na tela de Lixeira.
  deletedAt?: string
  deletedBy?: string
}

export interface Notification {
  id: string
  // Ausente para notificações de conta (ex.: contato aceitou convite) — não pertencem
  // a nenhum workspace específico, então aparecem independentemente de qual está ativo.
  workspaceId?: string
  title: string
  body: string
  read: boolean
  createdAt: string
  type: 'task' | 'project' | 'team' | 'system' | 'workspace'
  // Presentes quando a notificação se refere a uma tarefa ou projeto específico —
  // usados para levar o usuário até a página correspondente ao clicar. Ausentes
  // para eventos sem destino próprio (ex.: novo membro na equipe) ou cuja entidade
  // foi excluída (ex.: projeto excluído).
  entityType?: 'task' | 'project' | 'project_chat'
  entityId?: string
}

export type WidgetType =
  | 'summary'
  | 'tasks'
  | 'calendar'
  | 'projects'
  | 'profile'
  | 'team'
  | 'shortcuts'
  | 'utility'

// L = Grande · Inteiro (ocupa a linha toda), LH = Grande · Metade (mesmo
// conteúdo do L, mas ocupa só uma coluna no grid desktop), LS = Grande ·
// Dividido (só no widget de projetos: linha toda, com os itens em 2 colunas).
export type WidgetSize = 'S' | 'M' | 'L' | 'LH' | 'LS'

export interface DashboardWidget {
  id: string
  type: WidgetType
  size: WidgetSize
  visible: boolean
  order: number
}

export interface DashboardLayout {
  widgets: DashboardWidget[]
}

export type UsageMode = 'personal' | 'team' | 'client'

export interface User {
  id: string
  name: string
  email: string
  avatarColor: string
  // Foto de perfil (URL pública); sem ela, mostram-se as iniciais na cor.
  avatarUrl?: string
  usageMode: UsageMode
  timezone: string
  // Configurações > Tarefas concluídas: false pergunta (padrão atual), true
  // conclui o projeto automaticamente quando todas as tarefas terminam.
  autoCompleteProjects: boolean
  createdAt: string
}

export interface UserStats {
  streak: number
  tasksCompletedThisWeek: number
  weeklyProductivity: number
}
