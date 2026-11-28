import { ChevronDown, Copy, Filter, LayoutList, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { activeFilterCount, newTaskView } from '@/lib/taskViews'
import { cn } from '@/lib/utils'
import { confirmAction } from '@/store/confirmStore'
import { useDataStore } from '@/store/dataStore'
import type { Project, TaskView, TeamMember } from '@/types'
import { TaskViewSheet } from './TaskViewSheet'

interface TaskViewTabsProps {
  project: Project
  team: TeamMember[]
  // Id da visualização ativa (undefined = "Todas").
  activeId?: string
  onSelect: (id: string | undefined) => void
  // Botões que vêm antes das visualizações, na mesma linha (Nova tarefa etc.).
  children?: ReactNode
}

const tabClass = (active: boolean) =>
  cn(
    'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent',
    active ? 'bg-accent text-white' : 'bg-surface-alt text-text-muted hover:text-text',
  )

// Abas de visualização da aba Tarefas do projeto, como no Notion: "Todas" +
// as visualizações salvas (filtros e ordenação) + o botão de criar.
export function TaskViewTabs({ project, team, activeId, onSelect, children }: TaskViewTabsProps) {
  const setProjectTaskViews = useDataStore((s) => s.setProjectTaskViews)
  const views = project.taskViews
  const [editing, setEditing] = useState<{ view: TaskView; isNew: boolean } | null>(null)

  function save(view: TaskView) {
    const exists = views.some((item) => item.id === view.id)
    setProjectTaskViews(project.id, exists ? views.map((item) => (item.id === view.id ? view : item)) : [...views, view])
    onSelect(view.id)
  }

  function duplicate(view: TaskView) {
    const copy = { ...structuredClone(view), id: crypto.randomUUID(), name: `${view.name} (cópia)` }
    const index = views.findIndex((item) => item.id === view.id)
    setProjectTaskViews(project.id, [...views.slice(0, index + 1), copy, ...views.slice(index + 1)])
    onSelect(copy.id)
  }

  function remove(view: TaskView) {
    confirmAction({
      title: 'Excluir visualização',
      description: `Excluir a visualização "${view.name}"? As tarefas não são afetadas.`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        setProjectTaskViews(project.id, views.filter((item) => item.id !== view.id))
        onSelect(undefined)
      },
    })
  }

  return (
    <>
      <div className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1">
        {children}
        <div className="flex shrink-0 items-center gap-2" role="tablist" aria-label="Visualizações">
          <button
            type="button"
            role="tab"
            aria-selected={!activeId}
            aria-label="Todas"
            title="Todas as tarefas"
            onClick={() => onSelect(undefined)}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent',
              !activeId ? 'bg-accent text-white' : 'bg-surface-alt text-text hover:text-accent',
            )}
          >
            <LayoutList size={16} />
          </button>
          {views.map((view) => {
            const active = view.id === activeId
            const filters = activeFilterCount(view)
            const label = (
              <>
                {filters > 0 && <Filter size={13} aria-hidden="true" />}
                <span className="max-w-40 truncate">{view.name}</span>
              </>
            )
            if (!active) {
              return (
                <button key={view.id} type="button" role="tab" aria-selected={false} onClick={() => onSelect(view.id)} className={tabClass(false)}>
                  {label}
                </button>
              )
            }
            // A aba ativa abre o menu da visualização.
            return (
              <DropdownMenu
                key={view.id}
                label={`Opções da visualização ${view.name}`}
                renderTrigger={({ open, toggle }) => (
                  <button type="button" role="tab" aria-selected aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={tabClass(true)}>
                    {label}
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem icon={<Pencil size={14} />} label="Editar filtros e ordenação" onClick={() => { close(); setEditing({ view, isNew: false }) }} />
                    <MenuItem icon={<Copy size={14} />} label="Duplicar" onClick={() => { close(); duplicate(view) }} />
                    <MenuItem icon={<Trash2 size={14} />} label="Excluir" danger onClick={() => { close(); remove(view) }} />
                  </>
                )}
              </DropdownMenu>
            )
          })}
          <button
            type="button"
            onClick={() => setEditing({ view: newTaskView(crypto.randomUUID()), isNew: true })}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-text-faint transition-colors hover:bg-surface hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Plus size={15} />
            Nova visualização
          </button>
        </div>
      </div>
      <TaskViewSheet open={Boolean(editing)} onClose={() => setEditing(null)} view={editing?.view ?? null} isNew={editing?.isNew ?? false} team={team} onSave={save} />
    </>
  )
}
