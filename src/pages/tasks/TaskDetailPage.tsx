import { ArrowLeft, Check, CheckCheck, ChevronLeft, ChevronRight, Circle, MoreHorizontal, Pencil, Repeat, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useMatch, useNavigate, useParams } from 'react-router-dom'
import { ListCollapseButton } from '@/components/layout/ListCollapseButton'
import { AddSubItemMenu } from '@/components/tasks/AddSubItemMenu'
import { ReorderSubtasksSheet } from '@/components/tasks/ReorderSubtasksSheet'
import { TaskAttachments } from '@/components/tasks/TaskAttachments'
import { SubtaskMenu } from '@/components/tasks/SubtaskMenu'
import { TaskTables } from '@/components/tasks/TaskTables'
import { TaskFormSheet } from '@/components/tasks/TaskFormSheet'
import { Avatar } from '@/components/ui/Avatar'
import { PriorityBadge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleDescription } from '@/components/ui/CollapsibleDescription'
import { EmptyState } from '@/components/ui/EmptyState'
import { LinksList } from '@/components/ui/LinksField'
import { MentionText } from '@/components/ui/MentionText'
import { MentionTextArea } from '@/components/ui/MentionTextArea'
import { MessageComposer } from '@/components/ui/MessageComposer'
import { ReactionControl } from '@/components/ui/ReactionControl'
import { allTasksView, applyTaskView } from '@/lib/taskViews'
import { cn, completionState, formatDate, formatDue, isOverdue } from '@/lib/utils'
import { CompletionButton } from '@/components/tasks/CompletionButton'
import { useAuthStore } from '@/store/authStore'
import { confirmAction } from '@/store/confirmStore'
import { useDataStore, useWorkspaceTasks } from '@/store/dataStore'
import { useCommentReadStore } from '@/store/commentReadStore'
import { useTaskNavStore } from '@/store/taskNavStore'

export function TaskDetailPage() {
  const params = useParams<{ id?: string; taskId?: string }>()
  const id = params.taskId ?? params.id
  const projectContext = useMatch('/projects/:projectId/tasks/:taskId')
  const calendarContext = useMatch('/calendar/:id')
  const { search } = useLocation()
  const closeTo = calendarContext ? `/calendar${search}` : projectContext ? `/projects/${projectContext.params.projectId}` : '/tasks'
  const navigate = useNavigate()
  // Setas anterior/próxima: seguem a lista de onde a tarefa foi aberta.
  const navContext = projectContext ? `project:${projectContext.params.projectId}` : calendarContext ? null : 'tasks'
  const registeredIds = useTaskNavStore((s) => (s.context === navContext ? s.ids : null))
  // Sem a lista registrada (app recarregado, ou tarefa aberta por fora da
  // lista, como no Início), usa a ordem padrão da lista de origem.
  const workspaceTasks = useWorkspaceTasks()
  const navProject = useDataStore((s) => (projectContext ? s.projects.find((p) => p.id === projectContext.params.projectId) : undefined))
  const fallbackIds = useMemo(() => {
    if (registeredIds?.includes(id ?? '') || !navContext) return null
    if (navProject) return applyTaskView(workspaceTasks.filter((t) => t.projectId === navProject.id), allTasksView(navProject), new Date()).map((t) => t.id)
    if (navContext !== 'tasks') return null
    // Mesma ordem da lista da tela Tarefas: em progresso, a fazer, concluídas.
    return (['in_progress', 'todo', 'done'] as const).flatMap((status) => workspaceTasks.filter((t) => t.status === status).map((t) => t.id))
  }, [registeredIds, id, navContext, navProject, workspaceTasks])
  const navIds = fallbackIds ?? registeredIds
  const navIndex = navIds && id ? navIds.indexOf(id) : -1
  const prevId = navIndex > 0 ? navIds![navIndex - 1] : undefined
  const nextId = navIndex >= 0 && navIds && navIndex < navIds.length - 1 ? navIds[navIndex + 1] : undefined
  const taskPath = (taskId: string) => (projectContext ? `/projects/${projectContext.params.projectId}/tasks/${taskId}` : `/tasks/${taskId}`)
  const task = useDataStore((s) => s.tasks.find((t) => t.id === id))
  const project = useDataStore((s) => s.projects.find((p) => p.id === task?.projectId))
  // Filtra no corpo do componente (não dentro do seletor do zustand): um
  // `.filter()` ali criaria um array novo a cada notificação da store e
  // entraria em loop de re-render ("Maximum update depth exceeded").
  const team = useDataStore((s) => s.team)
  const files = useDataStore((s) => s.files)
  const assignees = team.filter((m) => task?.assigneeIds.includes(m.id))
  const toggleTaskStatus = useDataStore((s) => s.toggleTaskStatus)
  const deleteTask = useDataStore((s) => s.deleteTask)
  const addSubtask = useDataStore((s) => s.addSubtask)
  const updateTask = useDataStore((s) => s.updateTask)
  const editSubtask = useDataStore((s) => s.editSubtask)
  const toggleSubtask = useDataStore((s) => s.toggleSubtask)
  const setSubtaskCompletion = useDataStore((s) => s.setSubtaskCompletion)
  const setTaskCompletion = useDataStore((s) => s.setTaskCompletion)
  const removeSubtask = useDataStore((s) => s.removeSubtask)
  const addComment = useDataStore((s) => s.addComment)
  const reactions = useDataStore((s) => s.reactions)
  const toggleReaction = useDataStore((s) => s.toggleReaction)
  const currentUser = useAuthStore((s) => s.currentUser())

  const [editOpen, setEditOpen] = useState(false)
  const [reorderSubtasksOpen, setReorderSubtasksOpen] = useState(false)
  const [subtaskInput, setSubtaskInput] = useState('')
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null)
  const [editingSubtaskValue, setEditingSubtaskValue] = useState('')
  const [commentInput, setCommentInput] = useState('')
  const [showAttachments, setShowAttachments] = useState(false)
  const [addingSubtask, setAddingSubtask] = useState(false)
  const userId = useAuthStore((s) => s.currentUserId)
  const markCommentsRead = useCommentReadStore((s) => s.markCommentsRead)
  const latestComment = task?.comments.at(-1)

  useEffect(() => {
    if (!userId || !id || !latestComment) return
    const markVisibleCommentsRead = () => {
      if (document.visibilityState === 'visible') markCommentsRead(userId, id, latestComment)
    }
    markVisibleCommentsRead()
    document.addEventListener('visibilitychange', markVisibleCommentsRead)
    return () => document.removeEventListener('visibilitychange', markVisibleCommentsRead)
  }, [userId, id, latestComment, markCommentsRead])

  if (!task) {
    return (
      <div className="px-5 pt-[calc(env(safe-area-inset-top)+16px)]">
        <EmptyState icon={<Check size={22} />} title="Tarefa não encontrada" />
        {calendarContext && <button onClick={() => navigate(closeTo)} className="min-h-11 text-sm font-semibold text-accent">Voltar ao calendário</button>}
      </div>
    )
  }

  const overdue = isOverdue(task.dueDate, task.dueTime) && task.status !== 'done'

  function handleDelete() {
    if (!task) return
    confirmAction({
      title: 'Excluir tarefa',
      description: `Excluir a tarefa "${task.title}"? Ela vai para a Lixeira e pode ser restaurada em até 30 dias.`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        deleteTask(task.id)
        navigate(closeTo)
      },
    })
  }

  function handleAddSubtask() {
    if (!subtaskInput.trim() || !task) return
    addSubtask(task.id, subtaskInput.trim())
    setSubtaskInput('')
    setAddingSubtask(false)
  }

  function startEditSubtask(subtaskId: string, title: string) {
    setEditingSubtaskId(subtaskId)
    setEditingSubtaskValue(title)
  }

  function saveEditSubtask() {
    if (!task || !editingSubtaskId || !editingSubtaskValue.trim()) return
    editSubtask(task.id, editingSubtaskId, editingSubtaskValue.trim())
    setEditingSubtaskId(null)
  }

  function handleAddComment() {
    if (!commentInput.trim() || !task || !currentUser) return
    addComment(task.id, currentUser.id, commentInput.trim())
    setCommentInput('')
  }

  function handleAddTable() {
    if (!task) return
    const columnId = crypto.randomUUID()
    updateTask(task.id, {
      tables: [...(task.tables ?? []), {
        id: crypto.randomUUID(),
        title: '',
        columns: [{ id: columnId, title: 'Coluna 1' }],
        rows: [{ id: crypto.randomUUID(), cells: { [columnId]: '' } }],
      }],
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div data-detail-heading className="sticky top-0 z-20 -mb-4 flex flex-col gap-5 bg-base pb-4">
        <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+16px)]">
          <div className="flex items-center gap-2">
            <button aria-label={calendarContext ? 'Voltar ao calendário' : 'Voltar para tarefas'} onClick={() => navigate(closeTo)} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
              <ArrowLeft size={19} />
            </button>
            {!calendarContext && <ListCollapseButton />}
          </div>
          <div className="flex gap-2">
            {navIndex >= 0 && navIds!.length > 1 && (
              <>
                <button
                  aria-label="Tarefa anterior"
                  title="Tarefa anterior"
                  disabled={!prevId}
                  onClick={() => prevId && navigate(taskPath(prevId))}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted hover:text-accent disabled:opacity-40 disabled:hover:text-text-muted"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  aria-label="Próxima tarefa"
                  title="Próxima tarefa"
                  disabled={!nextId}
                  onClick={() => nextId && navigate(taskPath(nextId))}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted hover:text-accent disabled:opacity-40 disabled:hover:text-text-muted"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            <DropdownMenu
              label="Ações da tarefa"
              align="right"
              renderTrigger={({ open, toggle }) => (
                <button
                  onClick={toggle}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-label="Ações da tarefa"
                  title="Ações da tarefa"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted"
                >
                  <MoreHorizontal size={18} />
                </button>
              )}
            >
              {(close) => (
                <>
                  <MenuItem icon={<Pencil size={14} />} label="Editar tarefa" onClick={() => { close(); setEditOpen(true) }} />
                  {task.subtasks.length > 1 && (
                    <MenuItem icon={<SlidersHorizontal size={14} />} label="Reordenar subtarefas" onClick={() => { close(); setReorderSubtasksOpen(true) }} />
                  )}
                  <MenuItem icon={<Trash2 size={14} />} label="Excluir tarefa" danger onClick={() => { close(); handleDelete() }} />
                </>
              )}
            </DropdownMenu>
          </div>
        </header>

        <div className="flex flex-col gap-3 px-5">
          <div className="flex items-start gap-3">
            <CompletionButton
              state={completionState(task)}
              onToggle={() => toggleTaskStatus(task.id)}
              onSelect={(state) => setTaskCompletion(task.id, state)}
              label={task.title}
              className={cn('mt-0.5', task.status === 'done' ? (task.notFulfilled ? 'text-danger' : 'text-success') : 'text-text-faint')}
            >
              {task.status === 'done' ? task.notFulfilled ? <X size={24} /> : <CheckCheck size={24} /> : <Circle size={24} />}
            </CompletionButton>
            <h1 className={cn('flex flex-1 items-center gap-1.5 text-xl font-bold text-text', task.status === 'done' && 'line-through text-text-faint')}>
              {task.title}
              {(task.recurrence ?? project?.recurrence) && <Repeat size={15} className="shrink-0 text-text-faint" aria-label="Recorrente" />}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge priority={task.priority} />
            <StatusBadge status={task.status} />
            {project && (
              <button
                onClick={() => navigate(`/projects/${project.id}`)}
                className="flex items-center gap-1.5 rounded-full bg-surface-alt px-2.5 py-1 text-xs font-semibold text-text-muted"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: project.color }} />
                {project.name}
              </button>
            )}
            {task.startDate && (
              <span className="text-xs font-semibold text-text-faint">Início: {formatDate(task.startDate)}</span>
            )}
            {task.dueDate && (
              <span className={cn('text-xs font-semibold', overdue ? 'text-danger' : 'text-text-faint')}>
                Prazo: {formatDue(task.dueDate, task.dueTime, task.durationMinutes)}
              </span>
            )}
            {assignees.map((assignee) => (
              <span
                key={assignee.id}
                className="flex items-center gap-1.5 rounded-full bg-surface-alt py-1 pl-1 pr-2.5 text-xs font-semibold text-text-muted"
              >
                <Avatar name={assignee.name} color={assignee.avatarColor} src={assignee.avatarUrl} size="xs" />
                {assignee.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {(task.description || task.links.length > 0) && (
        <div className="flex flex-col gap-3 px-5">
        {task.description && (
          <CollapsibleDescription key={task.description} text={task.description} workspaceId={task.workspaceId} />
        )}
          <LinksList links={task.links} />
        </div>
      )}

      <div className="flex flex-col gap-3 px-5">
        <div className="flex items-center">
          <AddSubItemMenu
            onSubtask={() => setAddingSubtask(true)}
            onTable={handleAddTable}
            onAttachment={() => setShowAttachments(true)}
          />
        </div>
        <div className="flex flex-col gap-1">
          {task.subtasks.map((s) =>
            editingSubtaskId === s.id ? (
              <div key={s.id} className="flex flex-col gap-2 rounded-xl bg-surface px-3.5 py-2.5">
                <MentionTextArea
                  value={editingSubtaskValue}
                  onChange={setEditingSubtaskValue}
                  workspaceId={task.workspaceId}
                  singleLine
                  onEnterSubmit={saveEditSubtask}
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setEditingSubtaskId(null)}>
                    Cancelar
                  </Button>
                  <Button variant="secondary" size="sm" disabled={!editingSubtaskValue.trim()} onClick={saveEditSubtask}>
                    Salvar
                  </Button>
                </div>
              </div>
            ) : (
              <div key={s.id} className="flex items-start gap-3 rounded-xl px-1 py-2 hover:bg-surface-alt">
                <CompletionButton
                  state={completionState(s)}
                  onToggle={() => toggleSubtask(task.id, s.id)}
                  onSelect={(state) => setSubtaskCompletion(task.id, s.id, state)}
                  label={s.title}
                  className={cn('mt-0.5', s.done ? (s.notFulfilled ? 'text-danger' : 'text-success') : 'text-text-faint')}
                >
                  {s.done ? s.notFulfilled ? <X size={18} /> : <CheckCheck size={18} /> : <Circle size={18} />}
                </CompletionButton>
                <span className={cn('flex-1 whitespace-pre-wrap text-sm text-text', s.done && 'line-through text-text-faint')}>
                  <MentionText text={s.title} workspaceId={task.workspaceId} />
                </span>
                <SubtaskMenu
                  onCopy={() => void navigator.clipboard.writeText(s.title)}
                  onEdit={() => startEditSubtask(s.id, s.title)}
                  onDelete={() => removeSubtask(task.id, s.id)}
                />
              </div>
            ),
          )}
        </div>
        {addingSubtask && <div className="flex flex-col gap-2">
          <MentionTextArea
            value={subtaskInput}
            onChange={setSubtaskInput}
            workspaceId={task.workspaceId}
            placeholder="Nome da subtarefa"
            singleLine
            onEnterSubmit={handleAddSubtask}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setAddingSubtask(false); setSubtaskInput('') }}>Cancelar</Button>
            <Button variant="secondary" size="sm" disabled={!subtaskInput.trim()} onClick={handleAddSubtask}>Adicionar</Button>
          </div>
        </div>}
      </div>

      {(task.tables?.length ?? 0) > 0 && <div className="px-5"><TaskTables taskId={task.id} tables={task.tables ?? []} /></div>}
      {(showAttachments || files.some((file) => (file.taskIds ?? []).includes(task.id))) && <TaskAttachments taskId={task.id} />}

      <div className="flex flex-col gap-3 px-5 pb-2">
        <p className="text-sm font-bold text-text">Comentários</p>
        {task.comments.length === 0 ? (
          <p className="text-sm text-text-faint">Nenhum comentário ainda.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {task.comments.map((c) => {
              const member = team.find((m) => m.workspaceId === task.workspaceId && (m.linkedUserId === c.authorId || m.id === c.authorId))
              const author: { name: string; avatarColor: string; avatarUrl?: string } = c.authorId === currentUser?.id && currentUser
                ? currentUser
                : member ?? { name: 'Autor desconhecido', avatarColor: '#62667A' }
              return (
                <div key={c.id} className="flex gap-2.5">
                  <Avatar name={author.name} color={author.avatarColor} src={author.avatarUrl} size="xs" />
                  <ReactionControl
                    reactions={reactions.filter((reaction) => reaction.taskId === task.id && reaction.commentId === c.id)}
                    currentUserId={userId}
                    onReact={(emoji) => toggleReaction({ taskId: task.id, commentId: c.id }, emoji)}
                    fill
                  >
                    <div className="rounded-xl bg-surface p-3">
                      <p className="mb-1 text-xs font-semibold text-text-muted">{author.name}</p>
                      {/* Preserva as quebras de linha digitadas sem deixar palavra longa estourar o balão. */}
                      <p className="whitespace-pre-wrap break-words text-sm text-text">
                        <MentionText text={c.text} workspaceId={task.workspaceId} />
                      </p>
                      <p className="mt-1 text-[11px] text-text-faint">{formatDate(c.createdAt)}</p>
                    </div>
                  </ReactionControl>
                </div>
              )
            })}
          </div>
        )}
        <MessageComposer
          value={commentInput}
          onChange={setCommentInput}
          onSubmit={handleAddComment}
          placeholder="Escreva um comentário... Use @ para mencionar"
          sendLabel="Enviar comentário"
          workspaceId={task.workspaceId}
        />
      </div>

      <TaskFormSheet open={editOpen} onClose={() => setEditOpen(false)} task={task} />
      <ReorderSubtasksSheet open={reorderSubtasksOpen} onClose={() => setReorderSubtasksOpen(false)} taskId={task.id} />
    </div>
  )
}
