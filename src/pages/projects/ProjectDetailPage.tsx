import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ListCollapseButton } from '@/components/layout/ListCollapseButton'
import { InviteMemberSheet } from '@/components/projects/InviteMemberSheet'
import { ProjectChat } from '@/components/projects/ProjectChat'
import { ProjectFiles } from '@/components/projects/ProjectFiles'
import { ProjectFormSheet } from '@/components/projects/ProjectFormSheet'
import { TaskViewTabs } from '@/components/projects/TaskViewTabs'
import { ReorderTasksSheet } from '@/components/tasks/ReorderTasksSheet'
import { TaskFormSheet } from '@/components/tasks/TaskFormSheet'
import { TaskRow } from '@/components/tasks/TaskRow'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { CollapsibleDescription } from '@/components/ui/CollapsibleDescription'
import { EmptyState } from '@/components/ui/EmptyState'
import { LinksList } from '@/components/ui/LinksField'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { cn, formatDate } from '@/lib/utils'
import { ownAuthorIds } from '@/lib/ownAuthorIds'
import { applyTaskView } from '@/lib/taskViews'
import { useRegisterTaskNav } from '@/store/taskNavStore'
import { confirmAction } from '@/store/confirmStore'
import { useChatReadStore, useLastChatReadAt } from '@/store/chatReadStore'
import { useDataStore } from '@/store/dataStore'
import { useAuthStore } from '@/store/authStore'
import { useGroupDoneLast, useTaskSortStore } from '@/store/taskSortStore'

const tabs = [
  { key: 'overview', label: 'Visão geral' },
  { key: 'tasks', label: 'Tarefas' },
  { key: 'files', label: 'Arquivos' },
  { key: 'chat', label: 'Chat' },
  { key: 'team', label: 'Equipe' },
] as const

type TabKey = (typeof tabs)[number]['key']

const tabOrder = tabs.map((tab) => tab.key)

const slideVariants = {
  enter: (direction: number) => ({ opacity: 0, x: direction > 0 ? 48 : -48 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction > 0 ? -48 : 48 }),
}

// Botão "Ordenar tarefas" da aba Tarefas: oculto desde que as visualizações
// (filtros e ordenação) chegaram. O código fica para o caso de voltar; basta
// trocar para true.
const SHOW_REORDER_BUTTON = false

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const project = useDataStore((s) => s.projects.find((p) => p.id === id))
  const allTasks = useDataStore((s) => s.tasks)
  const allTeam = useDataStore((s) => s.team)
  const chatMessages = useDataStore((s) => s.chatMessages)
  const currentUserId = useAuthStore((s) => s.currentUserId)
  const lastChatReadAt = useLastChatReadAt(currentUserId ?? undefined, id)
  const markChatRead = useChatReadStore((s) => s.markChatRead)
  // Filtra por `project.workspaceId` (não pela workspace "atual" do usuário):
  // um membro pode ter sido convidado para um projeto de uma workspace que não
  // é a que está selecionada no momento, e ainda assim precisa ver as tarefas
  // e a equipe reais desse projeto.
  const tasks = allTasks.filter((t) => t.projectId === id).sort((a, b) => a.order - b.order)
  const team = project ? allTeam.filter((m) => m.workspaceId === project.workspaceId) : []
  const deleteProject = useDataStore((s) => s.deleteProject)
  const updateProject = useDataStore((s) => s.updateProject)
  // Só o dono do workspace pode apagar um projeto (ver policy de delete em
  // `projects`) — a UI espelha essa regra escondendo o botão pra quem não
  // tem permissão, em vez de deixar clicar e a ação falhar silenciosa/
  // visivelmente no banco.
  const isWorkspaceOwner = useDataStore((s) => (project ? s.workspaceRoles[project.workspaceId] === 'owner' : false))

  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab: TabKey = tabs.find((item) => item.key === requestedTab)?.key ?? 'tasks'
  const [slideDirection, setSlideDirection] = useState(1)
  const [editOpen, setEditOpen] = useState(false)
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [reorderOpen, setReorderOpen] = useState(false)
  const groupDoneLast = useGroupDoneLast(id ?? '')
  const toggleGroupDoneLast = useTaskSortStore((s) => s.toggleGroupDoneLast)

  const latestChatMessageAt = chatMessages
    .filter((message) => message.projectId === id)
    .reduce<string | undefined>((latest, message) => (!latest || message.createdAt > latest ? message.createdAt : latest), undefined)
  const ownAuthors = currentUserId && project ? ownAuthorIds(currentUserId, project.workspaceId, allTeam) : undefined
  const hasUnreadChat = Boolean(ownAuthors && chatMessages.some((message) =>
    message.projectId === id
    && (!lastChatReadAt || message.createdAt > lastChatReadAt)
    && !ownAuthors.has(message.authorId ?? ''),
  ))

  useEffect(() => {
    if (tab !== 'chat' || !currentUserId || !id || !latestChatMessageAt) return
    const markVisibleChatRead = () => {
      if (document.visibilityState === 'visible') {
        markChatRead(currentUserId, id, latestChatMessageAt)
      }
    }
    markVisibleChatRead()
    document.addEventListener('visibilitychange', markVisibleChatRead)
    return () => document.removeEventListener('visibilitychange', markVisibleChatRead)
  }, [tab, currentUserId, id, latestChatMessageAt, markChatRead])

  // Visualização salva escolhida na aba Tarefas (fica na URL, como a aba).
  const activeView = project?.taskViews.find((view) => view.id === searchParams.get('view'))
  const displayedTasks = activeView
    ? applyTaskView(tasks, activeView, new Date())
    : groupDoneLast
      ? [...tasks].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
      : tasks
  useRegisterTaskNav(`project:${id}`, displayedTasks.map((t) => t.id))

  if (!project) {
    return (
      <div className="px-5 pt-[calc(env(safe-area-inset-top)+16px)]">
        <EmptyState icon={<Calendar size={22} />} title="Projeto não encontrado" />
      </div>
    )
  }

  const done = tasks.filter((t) => t.status === 'done').length
  const pct = tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100)
  const members = team.filter((m) => project.memberIds.includes(m.id))
  const allTasksDone = tasks.length > 0 && done === tasks.length && project.status === 'active'

  function handleDelete() {
    if (!project) return
    confirmAction({
      title: 'Excluir projeto',
      description: `Excluir o projeto "${project.name}"? Ele vai para a Lixeira com as tarefas dele, e pode ser restaurado em até 30 dias.`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        deleteProject(project.id)
        navigate('/projects')
      },
    })
  }

  function handleToggleArchive() {
    if (!project) return
    if (project.status === 'archived') {
      updateProject(project.id, { status: 'active' })
      return
    }
    confirmAction({
      title: 'Arquivar projeto',
      description: `Arquivar "${project.name}"? Ele sai da lista de ativos, mas pode ser restaurado depois.`,
      confirmLabel: 'Arquivar',
      onConfirm: () => updateProject(project.id, { status: 'archived' }),
    })
  }

  function handleRemoveMember(memberId: string) {
    if (!project) return
    updateProject(project.id, { memberIds: project.memberIds.filter((id) => id !== memberId) })
  }

  function selectView(viewId: string | undefined) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (viewId) next.set('view', viewId)
      else next.delete('view')
      return next
    }, { replace: true })
  }

  function selectTab(nextTab: TabKey) {
    if (nextTab === tab) return
    setSlideDirection(tabOrder.indexOf(nextTab) > tabOrder.indexOf(tab) ? 1 : -1)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('tab', nextTab)
      return next
    }, { replace: true })
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 overflow-x-clip">
      <div data-detail-heading className="sticky top-0 z-20 flex flex-col gap-5 bg-base">
        <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+16px)]">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/projects')} aria-label="Voltar para projetos" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
              <ArrowLeft size={19} />
            </button>
            <ListCollapseButton />
          </div>
          <DropdownMenu
            label="Ações do projeto"
            align="right"
            renderTrigger={({ open, toggle }) => (
              <button
                onClick={toggle}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Ações do projeto"
                title="Ações do projeto"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted"
              >
                <MoreHorizontal size={18} />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem icon={<Pencil size={14} />} label="Editar projeto" onClick={() => { close(); setEditOpen(true) }} />
                <MenuItem
                  icon={project.status === 'archived' ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                  label={project.status === 'archived' ? 'Desarquivar projeto' : 'Arquivar projeto'}
                  onClick={() => { close(); handleToggleArchive() }}
                />
                {isWorkspaceOwner && (
                  <MenuItem icon={<Trash2 size={14} />} label="Excluir projeto" danger onClick={() => { close(); handleDelete() }} />
                )}
              </>
            )}
          </DropdownMenu>
        </header>

        <div className="flex flex-col gap-3 px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ backgroundColor: project.color }}>
              <Calendar size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="flex min-w-0 items-center gap-1.5 break-words text-xl font-bold text-text">
                <span className="min-w-0 break-words">{project.name}</span>
                {project.recurrence && <Repeat size={15} className="shrink-0 text-text-faint" aria-label="Recorrente" />}
              </h1>
              {project.dueDate && <p className="text-sm text-text-faint">Prazo: {formatDate(project.dueDate)}</p>}
            </div>
          </div>
          {project.description && (
            <div className="max-h-[24dvh] overflow-y-auto overscroll-contain">
              <CollapsibleDescription key={project.description} text={project.description} workspaceId={project.workspaceId} />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <ProgressBar value={pct} color={project.color} />
            <p className="text-xs font-medium text-text-muted">{pct}% concluído · {done}/{tasks.length} tarefas</p>
          </div>
        </div>

        <div className="grid w-full min-w-0 grid-cols-5 border-b border-border-soft px-2 sm:px-5">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => selectTab(t.key)}
              className={cn(
                'min-w-0 border-b-2 px-1 py-2.5 text-[11px] font-semibold transition-colors sm:px-2 sm:text-xs',
                tab === t.key ? 'border-accent text-accent' : 'border-transparent text-text-faint',
              )}
            >
              <span className="relative inline-flex max-w-full items-center gap-1">
                <span className="truncate">{t.label}</span>
                {t.key === 'chat' && hasUnreadChat && tab !== 'chat' && (
                  <span className="h-2 w-2 rounded-full bg-danger" aria-label="Nova mensagem" />
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 overflow-hidden px-5">
        <AnimatePresence initial={false} custom={slideDirection} mode="wait">
          <motion.div
            key={tab}
            custom={slideDirection}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
        {tab === 'overview' && (
          <div className="flex flex-col gap-3">
            {allTasksDone && (
              <div className="rounded-xl bg-success-soft p-4">
                <div className="mb-1 flex items-center gap-2">
                  <CheckCircle2 size={18} className="shrink-0 text-success" />
                  <p className="text-sm font-semibold text-text">Todas as tarefas do projeto foram concluídas</p>
                </div>
                <p className="mb-3 text-sm text-text-muted">Deseja marcar esse projeto como concluído ou mantê-lo em ativos?</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={project.completionAck ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => updateProject(project.id, { status: 'completed' })}
                  >
                    Concluir o projeto
                  </Button>
                  <Button
                    variant={project.completionAck ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => updateProject(project.id, { completionAck: true })}
                  >
                    Manter em ativos
                  </Button>
                </div>
              </div>
            )}
            <div className="rounded-xl bg-surface p-4">
              <p className="mb-2 text-sm font-semibold text-text">Membros</p>
              <div className="flex -space-x-2">
                {members.map((m) => (
                  <Avatar key={m.id} name={m.name} color={m.avatarColor} src={m.avatarUrl} size="sm" ring />
                ))}
                {members.length === 0 && <p className="text-sm text-text-faint">Nenhum membro ainda.</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface p-4">
                <p className="text-2xl font-bold text-text">{tasks.length}</p>
                <p className="text-xs text-text-faint">Tarefas totais</p>
              </div>
              <div className="rounded-xl bg-surface p-4">
                <p className="text-2xl font-bold text-text">{done}</p>
                <p className="text-xs text-text-faint">Concluídas</p>
              </div>
            </div>
            {project.links.length > 0 && (
              <div className="rounded-xl bg-surface p-4">
                <p className="mb-2 text-sm font-semibold text-text">Links</p>
                <LinksList links={project.links} />
              </div>
            )}
          </div>
        )}

        {tab === 'tasks' && (
          <div className="flex flex-col gap-3">
            <TaskViewTabs project={project} team={team} activeId={activeView?.id} onSelect={selectView}>
              <Button variant="secondary" size="sm" icon={<Plus size={15} />} onClick={() => setTaskFormOpen(true)} className="shrink-0">
                Nova tarefa
              </Button>
              {SHOW_REORDER_BUTTON && !activeView && tasks.length > 1 && (
                <button
                  onClick={() => setReorderOpen(true)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-alt text-text"
                  aria-label="Ordenar tarefas"
                >
                  <SlidersHorizontal size={16} />
                </button>
              )}
              {!activeView && tasks.length > 1 && (
                <button
                  onClick={() => toggleGroupDoneLast(project.id)}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    groupDoneLast ? 'bg-accent text-white' : 'bg-surface-alt text-text',
                  )}
                  aria-label="Agrupar tarefas concluídas no fim"
                  aria-pressed={groupDoneLast}
                >
                  <ListChecks size={16} />
                </button>
              )}
            </TaskViewTabs>
            {tasks.length === 0 ? (
              <EmptyState icon={<Calendar size={22} />} title="Nenhuma tarefa neste projeto" />
            ) : displayedTasks.length === 0 ? (
              <EmptyState icon={<Calendar size={22} />} title="Nenhuma tarefa nesta visualização" description="Mude os filtros pelo menu da visualização." />
            ) : (
              <div className="flex flex-col gap-1">
                {displayedTasks.map((t) => (
                  <TaskRow key={t.id} task={t} to={`/projects/${project.id}/tasks/${t.id}`} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'team' && (
          <div className="flex flex-col gap-3">
            <Button variant="secondary" size="sm" icon={<UserPlus size={15} />} onClick={() => setInviteOpen(true)} className="self-start">
              Convidar membro
            </Button>
            {members.length === 0 ? (
              <EmptyState icon={<Users size={22} />} title="Nenhum membro neste projeto" />
            ) : (
              <div className="flex flex-col gap-2">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-xl bg-surface p-3">
                    <Avatar name={m.name} color={m.avatarColor} src={m.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-text">{m.name}</p>
                      <p className="truncate text-xs text-text-faint">{m.role}</p>
                    </div>
                    <button
                      onClick={() => handleRemoveMember(m.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-text-faint hover:text-danger"
                      aria-label={`Remover ${m.name}`}
                    >
                      <UserX size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'files' && <ProjectFiles projectId={project.id} />}

        {tab === 'chat' && <ProjectChat projectId={project.id} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <ProjectFormSheet open={editOpen} onClose={() => setEditOpen(false)} project={project} />
      <TaskFormSheet open={taskFormOpen} onClose={() => setTaskFormOpen(false)} defaultProjectId={project.id} />
      <InviteMemberSheet open={inviteOpen} onClose={() => setInviteOpen(false)} project={project} />
      <ReorderTasksSheet open={reorderOpen} onClose={() => setReorderOpen(false)} tasks={tasks} />
    </div>
  )
}
