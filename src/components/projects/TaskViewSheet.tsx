import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Field, FieldLabel } from '@/components/ui/Input'
import { Sheet } from '@/components/ui/Sheet'
import { DUE_LABELS, normalizeSort, PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS } from '@/lib/taskViews'
import { useOnChange } from '@/lib/useOnChange'
import { cn } from '@/lib/utils'
import type { Priority, TaskStatus, TaskView, TaskViewDue, TeamMember } from '@/types'

interface TaskViewSheetProps {
  open: boolean
  onClose: () => void
  // Visualização a editar (ou o rascunho de uma nova).
  view: TaskView | null
  isNew: boolean
  team: TeamMember[]
  // Só a ordenação (visualização Todas): sem nome nem filtros.
  sortOnly?: boolean
  onSave: (view: TaskView) => void
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent',
        active ? 'bg-accent text-white' : 'bg-surface text-text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function TaskViewSheet({ open, onClose, view, isNew, team, sortOnly = false, onSave }: TaskViewSheetProps) {
  const [draft, setDraft] = useState<TaskView | null>(view)

  useOnChange(open && view ? view.id : null, (key) => {
    if (key !== null && view) setDraft({ ...view, sort: normalizeSort(view.sort) })
  })

  if (!draft) return null
  const { filters, sort } = draft
  const setFilters = (patch: Partial<TaskView['filters']>) => setDraft({ ...draft, filters: { ...filters, ...patch } })
  const setSort = (patch: Partial<TaskView['sort']>) => setDraft({ ...draft, sort: { ...sort, ...patch } })

  function handleSave() {
    if (!draft || !draft.name.trim()) return
    onSave({ ...draft, name: draft.name.trim() })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={sortOnly ? 'Editar ordenação' : isNew ? 'Nova visualização' : 'Editar visualização'}
      footer={
        <Button fullWidth size="lg" onClick={handleSave} disabled={!draft.name.trim()}>
          {sortOnly ? 'Salvar ordenação' : isNew ? 'Criar visualização' : 'Salvar alterações'}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {!sortOnly && (<>
        <Field label="Nome" placeholder="Ex: Minhas tarefas urgentes" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />

        <div className="flex flex-col gap-2">
          <FieldLabel>Status</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((status) => (
              <Chip key={status} active={filters.statuses.includes(status)} onClick={() => setFilters({ statuses: toggle(filters.statuses, status) })}>
                {STATUS_LABELS[status]}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Prioridade</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((priority) => (
              <Chip key={priority} active={filters.priorities.includes(priority)} onClick={() => setFilters({ priorities: toggle(filters.priorities, priority) })}>
                {PRIORITY_LABELS[priority]}
              </Chip>
            ))}
          </div>
        </div>

        {team.length > 0 && (
          <div className="flex flex-col gap-2">
            <FieldLabel>Responsáveis</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {team.map((member) => (
                <Chip key={member.id} active={filters.assigneeIds.includes(member.id)} onClick={() => setFilters({ assigneeIds: toggle(filters.assigneeIds, member.id) })}>
                  <Avatar name={member.name} color={member.avatarColor} src={member.avatarUrl} size="xs" />
                  {member.name.split(' ')[0]}
                </Chip>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <FieldLabel>Prazo</FieldLabel>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Prazo">
            {(Object.keys(DUE_LABELS) as TaskViewDue[]).map((due) => (
              <Chip key={due} active={filters.due === due} onClick={() => setFilters({ due })}>
                {DUE_LABELS[due]}
              </Chip>
            ))}
          </div>
        </div>

        </>)}

        <div className="flex flex-col gap-2">
          <FieldLabel>Ordenar por</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((field) => (
              <Chip key={field} active={sort.field === field} onClick={() => setSort({ field, direction: field === 'priority' ? 'desc' : 'asc' })}>
                {SORT_LABELS[field]}
              </Chip>
            ))}
          </div>
          {(
            <div className="flex gap-1 self-start rounded-full bg-surface p-1" role="radiogroup" aria-label="Direção da ordenação">
              {(['asc', 'desc'] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  role="radio"
                  aria-checked={sort.direction === direction}
                  onClick={() => setSort({ direction })}
                  className={cn(
                    'flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors',
                    sort.direction === direction ? 'bg-accent text-white' : 'text-text-faint hover:text-text',
                  )}
                >
                  {direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                  {direction === 'asc' ? 'Crescente' : 'Decrescente'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  )
}
