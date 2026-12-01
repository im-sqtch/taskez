import { Calendar as CalendarIcon, Check, ChevronLeft, ChevronRight, FolderKanban, Plus, Repeat, UserX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SubtaskMenu } from '@/components/tasks/SubtaskMenu'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Field, FieldLabel } from '@/components/ui/Input'
import { PendingAttachments, TaskAttachments } from '@/components/tasks/TaskAttachments'
import { uploadTaskAttachment } from '@/lib/taskAttachments'
import { useAuthStore } from '@/store/authStore'
import { withDraft } from '@/lib/links'
import { MentionText } from '@/components/ui/MentionText'
import { MentionTextArea } from '@/components/ui/MentionTextArea'
import { RecurrenceField } from '@/components/ui/RecurrenceField'
import { Sheet } from '@/components/ui/Sheet'
import { WEEKDAY_LABELS, addMonths, dateKey, formatMonthTitle, keyToDate, minutesToTime, monthGrid, timeToMinutes } from '@/lib/calendar'
import { isPushSubscribed } from '@/lib/push'
import { templateFromTask } from '@/lib/recurrence'
import { cn } from '@/lib/utils'
import { useDataStore, useWorkspaceProjects, useWorkspaceTeam } from '@/store/dataStore'
import type { Priority, RecurrenceRule, Task } from '@/types'
import { useOnChange } from '@/lib/useOnChange'

function formatShortDate(key: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(keyToDate(key)).replace('.', '')
}

interface TaskFormSheetProps {
  open: boolean
  onClose: () => void
  task?: Task
  defaultProjectId?: string
  defaultDueDate?: string
  // "HH:MM" — usado pelo calendário ao clicar num horário da grade.
  defaultDueTime?: string
}

const priorities: { value: Priority; label: string; color: string }[] = [
  { value: 'low', label: 'Baixa', color: 'var(--color-text-muted)' },
  { value: 'medium', label: 'Média', color: 'var(--color-accent)' },
  { value: 'high', label: 'Alta', color: 'var(--color-warning)' },
  { value: 'urgent', label: 'Urgente', color: 'var(--color-danger)' },
]

function withoutTemplate(rule: RecurrenceRule): RecurrenceRule {
  const { template: _template, ...rest } = rule
  return rest
}

// Algo que define as próximas ocorrências mudou? (Mudar a cadência em si não
// pergunta: a regra é sempre da série.)
function seriesFieldsChanged(task: Task, edit: Partial<Task>): boolean {
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  return !same(task.title, edit.title) || !same(task.description, edit.description) || !same(task.priority, edit.priority)
    || !same(task.assigneeIds, edit.assigneeIds) || !same(task.links, edit.links) || !same(task.dueDate, edit.dueDate) || !same(task.startDate, edit.startDate)
    || !same(task.dueTime, edit.dueTime) || !same(task.durationMinutes, edit.durationMinutes) || !same(task.reminderMinutes, edit.reminderMinutes)
}

const REMINDER_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Nenhum', value: null },
  { label: 'No horário', value: 0 },
  { label: '5 min antes', value: 5 },
  { label: '15 min antes', value: 15 },
  { label: '30 min antes', value: 30 },
  { label: '1 h antes', value: 60 },
  { label: '1 dia antes', value: 1440 },
]

function TimeInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <label className="ui-field flex h-13 min-w-0 items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 text-sm text-text transition-colors focus-within:border-accent">
        <input
          id={id}
          type="time"
          step={300}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn('min-w-0 flex-1 bg-transparent text-sm outline-none', value ? 'text-text' : 'text-text-faint')}
        />
      </label>
    </div>
  )
}

function DateButton({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel>{label}</FieldLabel>
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}: ${value ? formatShortDate(value) : 'Nenhum'}`}
        className="ui-field flex h-13 items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 text-left text-sm text-text outline-none transition-colors focus:border-accent"
      >
        <CalendarIcon size={16} className="shrink-0 text-text-faint" />
        <span className={cn('flex-1 truncate', !value && 'text-text-faint')}>{value ? formatShortDate(value) : 'Nenhum'}</span>
      </button>
    </div>
  )
}

export function TaskFormSheet({ open, onClose, task, defaultProjectId, defaultDueDate, defaultDueTime }: TaskFormSheetProps) {
  const projects = useWorkspaceProjects()
  const team = useWorkspaceTeam()
  const addTask = useDataStore((s) => s.addTask)
  const updateTask = useDataStore((s) => s.updateTask)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  const defaultAssigneeId = useDataStore((s) => s.workspaces.find((w) => w.id === s.currentWorkspaceId)?.defaultAssigneeId)
  const allProjects = useDataStore((s) => s.projects)
  // A sheet pode ser aberta a partir de um projeto de outra workspace (a lista
  // de projetos do formulário é a da workspace atual, mas o projeto de origem
  // manda mais).
  const mentionWorkspaceId =
    task?.workspaceId ?? allProjects.find((p) => p.id === defaultProjectId)?.workspaceId ?? currentWorkspaceId

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [projectId, setProjectId] = useState<string | undefined>(defaultProjectId)
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const currentUser = useAuthStore((st) => st.currentUser())
  const [endTime, setEndTime] = useState('')
  const [reminder, setReminder] = useState<number | null>(null)
  const [pushAvailable, setPushAvailable] = useState<boolean | null>(null)
  const [subtasks, setSubtasks] = useState<string[]>([])
  const [subtaskInput, setSubtaskInput] = useState('')
  const [editingSubtaskIndex, setEditingSubtaskIndex] = useState<number | null>(null)
  const [editingSubtaskValue, setEditingSubtaskValue] = useState('')
  const [recurrence, setRecurrence] = useState<RecurrenceRule | undefined>(undefined)
  // Qual data o calendário da sheet está escolhendo.
  const [dateSheet, setDateSheet] = useState<'start' | 'due' | null>(null)
  const [projectSheetOpen, setProjectSheetOpen] = useState(false)
  const [calendarCursor, setCalendarCursor] = useState(() => new Date())

  // Reinicia o formulário ao abrir (ou ao trocar a tarefa/valores sugeridos com ele aberto).
  useOnChange(open ? [task?.id, defaultProjectId, defaultAssigneeId, defaultDueDate, defaultDueTime].join('|') : null, (openKey) => {
    if (openKey === null) return
    setTitle(task?.title ?? '')
    setDescription(task?.description ?? '')
    setPriority(task?.priority ?? 'medium')
    setProjectId(task?.projectId ?? defaultProjectId)
    setAssigneeIds(task?.assigneeIds ?? (defaultAssigneeId ? [defaultAssigneeId] : []))
    // Tarefa nova: início e prazo no dia clicado no calendário, ou hoje.
    const newTaskDay = defaultDueDate ?? dateKey(new Date())
    const initialDate = task ? task.dueDate?.slice(0, 10) ?? '' : newTaskDay
    setDueDate(initialDate)
    setStartDate(task ? task.startDate?.slice(0, 10) ?? '' : newTaskDay)
    const initialTime = task ? task.dueTime ?? '' : initialDate ? defaultDueTime ?? '' : ''
    setDueTime(initialTime)
    setEndTime(initialTime && task?.durationMinutes ? minutesToTime(timeToMinutes(initialTime) + task.durationMinutes) : '')
    // Tarefa nova com horário: lembra no horário (dá para trocar ou tirar).
    setReminder(task ? task.reminderMinutes ?? null : 0)
    setCalendarCursor(initialDate ? keyToDate(initialDate) : new Date())
    setSubtasks(task?.subtasks.map((s) => s.title) ?? [])
    setSubtaskInput('')
    setEditingSubtaskIndex(null)
    setRecurrence(task?.recurrence)
    setPendingFiles([])
  })

  function openDateSheet(which: 'start' | 'due') {
    const current = which === 'start' ? startDate : dueDate
    if (current) setCalendarCursor(keyToDate(current))
    setDateSheet(which)
  }

  function addSubtaskDraft() {
    if (!subtaskInput.trim()) return
    setSubtasks((prev) => [...prev, subtaskInput.trim()])
    setSubtaskInput('')
  }

  function saveEditSubtaskDraft() {
    if (editingSubtaskIndex === null || !editingSubtaskValue.trim()) return
    setSubtasks((prev) => prev.map((t, idx) => (idx === editingSubtaskIndex ? editingSubtaskValue.trim() : t)))
    setEditingSubtaskIndex(null)
  }

  function toggleAssignee(memberId: string) {
    setAssigneeIds((prev) => (prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]))
  }

  // Duração vem do término escolhido (precisa ser depois do início, no mesmo dia).
  const duration = dueTime && endTime ? timeToMinutes(endTime) - timeToMinutes(dueTime) : 0
  const endTimeInvalid = Boolean(dueTime && endTime && duration <= 0)

  // O lembrete chega por push: avisa se este aparelho ainda não recebe notificações.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    void isPushSubscribed().then((subscribed) => { if (!cancelled) setPushAvailable(subscribed) }).catch(() => {})
    return () => { cancelled = true }
  }, [open])

  // Série recorrente com regra própria (a "cabeça" é o ciclo atual, que guarda a regra).
  const allTasks = useDataStore((s) => s.tasks)
  const seriesHead = task
    ? task.recurrence
      ? task
      : task.seriesId ? allTasks.find((item) => item.id !== task.id && item.recurrence && (item.seriesId ?? item.id) === task.seriesId) : undefined
    : undefined
  const [pendingEdit, setPendingEdit] = useState<Partial<Task> | null>(null)

  function applyEdit(scope: 'this' | 'all') {
    if (!task || !pendingEdit || !seriesHead) return
    const edit = pendingEdit
    if (seriesHead.id === task.id) {
      const rule = edit.recurrence
      if (scope === 'all') {
        updateTask(task.id, { ...edit, recurrence: rule ? withoutTemplate(rule) : undefined })
      } else {
        // Guarda como os próximos ciclos devem ser antes de aplicar a edição.
        const template = task.recurrence?.template ?? templateFromTask(task)
        updateTask(task.id, { ...edit, recurrence: rule ? { ...rule, template } : undefined })
      }
    } else {
      updateTask(task.id, { ...edit, recurrence: undefined })
      if (scope === 'all' && seriesHead.recurrence) {
        updateTask(seriesHead.id, {
          title: edit.title,
          description: edit.description,
          priority: edit.priority,
          assigneeIds: edit.assigneeIds,
          links: edit.links,
          dueTime: edit.dueTime,
          durationMinutes: edit.durationMinutes,
          reminderMinutes: edit.reminderMinutes,
          recurrence: withoutTemplate(seriesHead.recurrence),
        })
      }
    }
    setPendingEdit(null)
    onClose()
  }

  function handleSubmit() {
    if (!title.trim() || endTimeInvalid) return
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      projectId,
      assigneeIds,
      startDate: startDate ? new Date(startDate).toISOString() : undefined,
      dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      dueTime: dueDate && dueTime ? dueTime : undefined,
      durationMinutes: dueDate && dueTime && duration ? duration : undefined,
      reminderMinutes: dueDate && dueTime && reminder !== null ? reminder : undefined,
      // Links não são mais editados no formulário (deram lugar aos anexos); os existentes ficam.
      links: task?.links ?? [],
      recurrence,
    }
    if (task) {
      // Tarefa de uma série recorrente: pergunta se a edição vale só para esta
      // ocorrência ou também para as próximas.
      if (seriesHead && seriesFieldsChanged(task, payload)) {
        setPendingEdit(payload)
        return
      }
      updateTask(task.id, payload)
    } else {
      const newTaskId = addTask({
        ...payload,
        // Inclui o rascunho ainda não confirmado com "+"/Enter — sem isso, a
        // última subtarefa digitada se perdia silenciosamente ao criar.
        subtasks: withDraft(subtasks, subtaskInput).map((t) => ({ id: crypto.randomUUID(), title: t, done: false })),
      })
      if (pendingFiles.length && currentUser) {
        const workspaceId = mentionWorkspaceId
        void (async () => {
          for (const file of pendingFiles) await uploadTaskAttachment(file, { taskId: newTaskId, workspaceId, userId: currentUser.id })
        })()
      }
    }
    onClose()
  }

  return (
    <>
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? 'Editar tarefa' : 'Nova tarefa'}
      footer={
        <Button fullWidth size="lg" onClick={handleSubmit} disabled={!title.trim()}>
          {task ? 'Salvar alterações' : 'Criar tarefa'}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Field
          label="Título"
          placeholder="Ex: Enviar proposta para o cliente"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
        <MentionTextArea
          label="Descrição (opcional)"
          placeholder="Adicione detalhes... Use @ para mencionar"
          value={description}
          onChange={setDescription}
          workspaceId={mentionWorkspaceId}
        />


        <div className="flex flex-col gap-1.5">
          <FieldLabel>Prioridade</FieldLabel>
          <div className="flex gap-2">
            {priorities.map((p) => (
              <button
                key={p.value}
                onClick={() => setPriority(p.value)}
                className={cn(
                  'flex-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors',
                  priority === p.value ? 'border-transparent text-white' : 'border-border text-text-muted',
                )}
                style={priority === p.value ? { backgroundColor: p.color } : undefined}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <FieldLabel>Delegar para</FieldLabel>
          <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
            <button onClick={() => setAssigneeIds([])} className="flex shrink-0 flex-col items-center gap-1.5">
              <div
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed text-text-faint',
                  assigneeIds.length === 0 ? 'border-accent text-accent' : 'border-border',
                )}
              >
                <UserX size={17} />
              </div>
              <span className={cn('text-[11px] font-medium', assigneeIds.length === 0 ? 'text-accent' : 'text-text-faint')}>
                Ninguém
              </span>
            </button>
            {team.map((member) => {
              const selected = assigneeIds.includes(member.id)
              return (
                <button
                  key={member.id}
                  onClick={() => toggleAssignee(member.id)}
                  className="flex shrink-0 flex-col items-center gap-1.5"
                >
                  <div className="relative">
                    <Avatar
                      name={member.name}
                      color={member.avatarColor}
                      src={member.avatarUrl}
                      size="md"
                      className={cn(selected && 'ring-2 ring-accent ring-offset-2 ring-offset-surface-alt')}
                    />
                    {selected && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white ring-2 ring-surface-alt">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <span className={cn('max-w-14 truncate text-[11px] font-medium', selected ? 'text-accent' : 'text-text-faint')}>
                    {member.name.split(' ')[0]}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <DateButton label="Início" value={startDate} onClick={() => openDateSheet('start')} />
          <DateButton label="Prazo" value={dueDate} onClick={() => openDateSheet('due')} />
          <div className="flex flex-col gap-1.5">
            <FieldLabel>Projeto</FieldLabel>
            <button
              type="button"
              onClick={() => setProjectSheetOpen(true)}
              className="ui-field flex h-13 items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 text-left text-sm text-text outline-none transition-colors focus:border-accent"
            >
              <FolderKanban size={16} className="shrink-0 text-text-faint" />
              <span className={cn('flex-1 truncate', !projectId && 'text-text-faint')}>
                {projects.find((p) => p.id === projectId)?.name ?? 'Nenhum'}
              </span>
            </button>
          </div>
          <div className="min-w-0"><RecurrenceField value={recurrence} onChange={setRecurrence} /></div>
          {dueDate && <TimeInput id="task-due-time" label="Começa às (opcional)" value={dueTime} onChange={setDueTime} />}
          {dueDate && dueTime && <TimeInput id="task-end-time" label="Termina às (opcional)" value={endTime} onChange={setEndTime} />}
        </div>

        {dueDate && (
          <div className="flex flex-col gap-3">
            {!dueTime && <p className="-mt-3 text-xs text-text-faint">Sem horário, a tarefa vale para o dia inteiro.</p>}
            {endTimeInvalid && <p role="alert" className="-mt-1 text-xs font-medium text-danger">O término precisa ser depois do início.</p>}
            {dueTime && (
              <div className="flex flex-col gap-1.5">
                <FieldLabel>Lembrete</FieldLabel>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Lembrete">
                  {REMINDER_OPTIONS.map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      role="radio"
                      aria-checked={reminder === option.value}
                      onClick={() => setReminder(option.value)}
                      className={cn('shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors', reminder === option.value ? 'bg-accent text-white' : 'bg-surface text-text-muted')}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {reminder !== null && pushAvailable === false && <p className="text-xs text-text-faint">Para receber o lembrete neste aparelho, ative as notificações em Configurações.</p>}
              </div>
            )}
            {dueTime && <Button variant="ghost" size="sm" className="self-start" onClick={() => { setDueTime(''); setEndTime('') }}>Remover horário</Button>}
          </div>
        )}

        {!task && (
          <div className="flex flex-col gap-2">
            <FieldLabel>Subtarefas</FieldLabel>
            {subtasks.map((s, i) =>
              editingSubtaskIndex === i ? (
                <div key={i} className="flex flex-col gap-2 rounded-xl bg-surface px-3.5 py-2.5">
                  <MentionTextArea
                    value={editingSubtaskValue}
                    onChange={setEditingSubtaskValue}
                    workspaceId={mentionWorkspaceId}
                    singleLine
                    onEnterSubmit={saveEditSubtaskDraft}
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditingSubtaskIndex(null)}>
                      Cancelar
                    </Button>
                    <Button variant="secondary" size="sm" disabled={!editingSubtaskValue.trim()} onClick={saveEditSubtaskDraft}>
                      Salvar
                    </Button>
                  </div>
                </div>
              ) : (
                <div key={i} className="flex items-start justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 text-sm">
                  <span className="flex-1 whitespace-pre-wrap text-text">
                    <MentionText text={s} workspaceId={mentionWorkspaceId} />
                  </span>
                  <SubtaskMenu
                    onCopy={() => void navigator.clipboard.writeText(s)}
                    onEdit={() => {
                      setEditingSubtaskIndex(i)
                      setEditingSubtaskValue(s)
                    }}
                    onDelete={() => setSubtasks((prev) => prev.filter((_, idx) => idx !== i))}
                  />
                </div>
              ),
            )}
            <MentionTextArea
              value={subtaskInput}
              onChange={setSubtaskInput}
              workspaceId={mentionWorkspaceId}
              placeholder="Adicionar subtarefa"
              singleLine
              onEnterSubmit={addSubtaskDraft}
            />
            <Button variant="secondary" size="sm" icon={<Plus size={15} />} onClick={addSubtaskDraft} className="self-end">
              Adicionar
            </Button>
          </div>
        )}

        {/* Anexos: na edição, os da própria tarefa; na criação, ficam na fila e sobem ao criar. */}
        {task ? (
          <TaskAttachments taskId={task.id} inset={false} />
        ) : (
          <PendingAttachments files={pendingFiles} onChange={setPendingFiles} />
        )}
      </div>
    </Sheet>

    <Sheet
      open={dateSheet !== null}
      onClose={() => setDateSheet(null)}
      title={dateSheet === 'start' ? 'Início' : 'Prazo'}
      headerAction={
        (dateSheet === 'start' ? startDate : dueDate) ? (
          <button
            onClick={() => {
              if (dateSheet === 'start') {
                setStartDate('')
              } else {
                setDueDate('')
                setDueTime('')
              }
              setDateSheet(null)
            }}
            className="rounded-full px-2.5 py-1 text-xs font-semibold text-text-muted hover:text-danger"
          >
            Remover
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-text">{formatMonthTitle(calendarCursor)}</h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCalendarCursor((c) => addMonths(c, -1))}
              aria-label="Mês anterior"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-text-muted transition-colors hover:text-text"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCalendarCursor((c) => addMonths(c, 1))}
              aria-label="Próximo mês"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-text-muted transition-colors hover:text-text"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7">
          {WEEKDAY_LABELS.map((label, i) => (
            <span key={i} className="pb-1 text-center text-[11px] font-semibold uppercase text-text-faint">
              {label}
            </span>
          ))}
          {monthGrid(calendarCursor).map((date) => {
            const key = dateKey(date)
            const selected = key === (dateSheet === 'start' ? startDate : dueDate)
            const muted = date.getMonth() !== calendarCursor.getMonth()
            return (
              <button
                key={key}
                onClick={() => {
                  // O início nunca fica depois do prazo: empurra a outra data junto.
                  if (dateSheet === 'start') {
                    setStartDate(key)
                    if (dueDate && dueDate < key) setDueDate(key)
                  } else {
                    setDueDate(key)
                    if (startDate && startDate > key) setStartDate(key)
                  }
                  setDateSheet(null)
                }}
                className="flex items-center justify-center py-1"
              >
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-sm tabular-nums transition-colors',
                    selected && 'bg-accent font-bold text-white',
                    !selected && muted && 'text-text-faint',
                    !selected && !muted && 'font-medium text-text',
                  )}
                >
                  {date.getDate()}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Sheet>

    <Sheet open={Boolean(pendingEdit)} onClose={() => setPendingEdit(null)} title="Editar tarefa recorrente" subtitle="Onde aplicar as alterações?">
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => applyEdit('this')} className="flex items-start gap-3 rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt text-text-muted"><CalendarIcon size={16} /></span>
          <span className="flex flex-col gap-0.5"><span className="text-sm font-semibold text-text">Só esta tarefa</span><span className="text-xs text-text-muted">As próximas ocorrências continuam como antes.</span></span>
        </button>
        <button type="button" onClick={() => applyEdit('all')} className="flex items-start gap-3 rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt text-text-muted"><Repeat size={16} /></span>
          <span className="flex flex-col gap-0.5"><span className="text-sm font-semibold text-text">Esta e as próximas</span><span className="text-xs text-text-muted">A mudança vale também para as próximas ocorrências.</span></span>
        </button>
      </div>
    </Sheet>

    <Sheet open={projectSheetOpen} onClose={() => setProjectSheetOpen(false)} title="Projeto">
      <div className="flex flex-col gap-1.5">
        <button
          onClick={() => {
            setProjectId(undefined)
            setProjectSheetOpen(false)
          }}
          className={cn(
            'flex items-center justify-between rounded-xl px-3.5 py-3 text-left text-sm font-medium transition-colors',
            !projectId ? 'bg-accent-soft text-accent' : 'text-text',
          )}
        >
          Nenhum
          {!projectId && <Check size={16} />}
        </button>
        {projects.map((p) => {
          const isCurrent = p.id === projectId
          return (
            <button
              key={p.id}
              onClick={() => {
                setProjectId(p.id)
                setProjectSheetOpen(false)
              }}
              className={cn(
                'flex items-center justify-between rounded-xl px-3.5 py-3 text-left text-sm font-medium transition-colors',
                isCurrent ? 'bg-accent-soft text-accent' : 'text-text',
              )}
            >
              <span className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                {p.name}
              </span>
              {isCurrent && <Check size={16} />}
            </button>
          )
        })}
      </div>
    </Sheet>
    </>
  )
}
