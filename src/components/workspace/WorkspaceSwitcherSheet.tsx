import { Check, FolderKanban, Layers, LayoutDashboard, LogOut, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { Field } from '@/components/ui/Input'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'
import { confirmAction } from '@/store/confirmStore'
import { useDataStore } from '@/store/dataStore'
import type { Workspace } from '@/types'
import { useOnChange } from '@/lib/useOnChange'
import { useNavigate } from 'react-router-dom'
import { useUiStore } from '@/store/uiStore'

interface WorkspaceSwitcherSheetProps {
  open: boolean
  onClose: () => void
}

const COLORS = ['#7C5CFF', '#3B9EFF', '#34D399', '#F5A524', '#F5455C', '#FF7CE0']

export function WorkspaceSwitcherSheet({ open, onClose }: WorkspaceSwitcherSheetProps) {
  const workspaces = useDataStore((s) => s.workspaces)
  const currentWorkspaceId = useDataStore((s) => s.currentWorkspaceId)
  const workspaceRoles = useDataStore((s) => s.workspaceRoles)
  const projects = useDataStore((s) => s.projects)
  const team = useDataStore((s) => s.team)
  const switchWorkspace = useDataStore((s) => s.switchWorkspace)
  const addWorkspace = useDataStore((s) => s.addWorkspace)
  const updateWorkspace = useDataStore((s) => s.updateWorkspace)
  const deleteWorkspace = useDataStore((s) => s.deleteWorkspace)
  const leaveWorkspace = useDataStore((s) => s.leaveWorkspace)
  const openCustomizeDashboard = useUiStore((s) => s.openCustomizeDashboard)
  const navigate = useNavigate()

  const [view, setView] = useState<'list' | 'form'>('list')
  const [editing, setEditing] = useState<Workspace | undefined>(undefined)
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0]!)
  const [defaultAssigneeId, setDefaultAssigneeId] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()

  useOnChange(open, (isOpen) => { if (!isOpen) setView('list') })

  function openCreate() {
    setEditing(undefined)
    setName('')
    setColor(COLORS[Math.floor(Math.random() * COLORS.length)]!)
    setDefaultAssigneeId(undefined)
    setSaveError(undefined)
    setView('form')
  }

  function openEdit(workspace: Workspace) {
    setEditing(workspace)
    setName(workspace.name)
    setColor(workspace.color)
    setDefaultAssigneeId(workspace.defaultAssigneeId)
    setSaveError(undefined)
    setView('form')
  }

  function handleDelete(workspace: Workspace) {
    confirmAction({
      title: 'Excluir workspace',
      description: `Essa ação não pode ser desfeita. Todos os projetos, tarefas e a equipe de "${workspace.name}" serão apagados.`,
      confirmLabel: 'Excluir',
      danger: true,
      confirmText: workspace.name,
      onConfirm: () => deleteWorkspace(workspace.id),
    })
  }

  // O painel é de cada workspace: troca para ela e abre o Início personalizando.
  function customizeDashboard(workspace: Workspace) {
    if (workspace.id !== currentWorkspaceId) switchWorkspace(workspace.id)
    onClose()
    navigate('/dashboard')
    openCustomizeDashboard()
  }

  function handleLeave(workspace: Workspace) {
    confirmAction({
      title: 'Sair da workspace',
      description: `Sair de "${workspace.name}"? Você perde acesso a ela, mas ela continua existindo para os outros membros.`,
      confirmLabel: 'Sair',
      danger: true,
      onConfirm: () => leaveWorkspace(workspace.id),
    })
  }

  async function handleSubmit() {
    if (!name.trim()) return
    if (editing) {
      setSaving(true)
      setSaveError(undefined)
      const result = await updateWorkspace(editing.id, { name: name.trim(), color, defaultAssigneeId })
      setSaving(false)
      if (!result.ok) {
        setSaveError(result.error)
        return
      }
      setView('list')
    } else {
      addWorkspace(name.trim(), color)
      onClose()
    }
  }

  if (view === 'form') {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        title={editing ? 'Editar workspace' : 'Novo workspace'}
        footer={
          <Button fullWidth size="lg" onClick={handleSubmit} disabled={!name.trim() || saving}>
            {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar workspace'}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Nome do workspace" placeholder="Ex: Projetos Pessoais" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          {saveError && <p className="text-sm text-danger">{saveError}</p>}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-text-muted">Cor</p>
            <div className="flex gap-3">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className="flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90"
                  style={{ backgroundColor: c }}
                  aria-label={c}
                >
                  {color === c && <Check size={18} className="text-white" />}
                </button>
              ))}
            </div>
          </div>
          {editing && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-text-muted">Responsável padrão</p>
              <p className="text-xs text-text-faint">Será pré-marcado ao criar uma tarefa ou projeto.</p>
              <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
                <button onClick={() => setDefaultAssigneeId(undefined)} className="flex shrink-0 flex-col items-center gap-1.5">
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-full bg-surface-alt text-xs font-semibold text-text-faint',
                      !defaultAssigneeId && 'ring-2 ring-accent ring-offset-2 ring-offset-surface-alt',
                    )}
                  >
                    —
                  </div>
                  <span className={cn('text-[11px] font-medium', !defaultAssigneeId ? 'text-accent' : 'text-text-faint')}>Nenhum</span>
                </button>
                {team
                  .filter((member) => member.workspaceId === editing.id)
                  .map((member) => {
                    const selected = defaultAssigneeId === member.id
                    return (
                      <button key={member.id} onClick={() => setDefaultAssigneeId(member.id)} className="flex shrink-0 flex-col items-center gap-1.5">
                        <Avatar
                          name={member.name}
                          color={member.avatarColor}
                          src={member.avatarUrl}
                          size="md"
                          className={cn(!selected && 'opacity-50', selected && 'ring-2 ring-accent ring-offset-2 ring-offset-surface-alt')}
                        />
                        <span className={cn('max-w-14 truncate text-[11px] font-medium', selected ? 'text-accent' : 'text-text-faint')}>
                          {member.name.split(' ')[0]}
                        </span>
                      </button>
                    )
                  })}
              </div>
            </div>
          )}
          {!editing && (
            <p className="text-xs text-text-faint">A equipe do workspace atual será copiada para o novo, para você já ter com quem trabalhar.</p>
          )}
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title="Workspaces" subtitle="Troque de contexto ou crie um novo">
      <div className="flex flex-col gap-2">
        {workspaces.map((w) => {
          const isCurrent = w.id === currentWorkspaceId
          const projectCount = projects.filter((p) => p.workspaceId === w.id).length
          return (
            <div
              key={w.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                switchWorkspace(w.id)
                onClose()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  switchWorkspace(w.id)
                  onClose()
                }
              }}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                isCurrent ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface',
              )}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: w.color }}>
                <Layers size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text">{w.name}</p>
                <p className="flex items-center gap-1 text-xs text-text-faint">
                  <FolderKanban size={11} /> {projectCount} {projectCount === 1 ? 'projeto' : 'projetos'}
                </p>
              </div>
              {isCurrent && <Check size={16} className="shrink-0 text-accent" />}
              {/* Menu "…": os cliques nele não podem chegar à linha (que troca de workspace). */}
              <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="shrink-0">
                <DropdownMenu
                  label={`Opções de ${w.name}`}
                  align="right"
                  renderTrigger={({ open: menuOpen, toggle }) => (
                    <button
                      type="button"
                      onClick={toggle}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      aria-label={`Opções de ${w.name}`}
                      title="Opções"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-text-faint hover:text-accent"
                    >
                      <MoreHorizontal size={16} />
                    </button>
                  )}
                >
                  {(close) => (
                    <>
                      <MenuItem icon={<Pencil size={14} />} label="Editar workspace" onClick={() => { close(); openEdit(w) }} />
                      <MenuItem icon={<LayoutDashboard size={14} />} label="Personalizar painel" onClick={() => { close(); customizeDashboard(w) }} />
                      {workspaces.length > 1 && workspaceRoles[w.id] === 'owner' && (
                        <MenuItem icon={<Trash2 size={14} />} label="Excluir workspace" danger onClick={() => { close(); handleDelete(w) }} />
                      )}
                      {workspaces.length > 1 && workspaceRoles[w.id] !== 'owner' && (
                        <MenuItem icon={<LogOut size={14} />} label="Sair da workspace" danger onClick={() => { close(); handleLeave(w) }} />
                      )}
                    </>
                  )}
                </DropdownMenu>
              </span>
            </div>
          )
        })}

        <button onClick={openCreate} className="flex items-center gap-3 rounded-xl border border-dashed border-border p-3 text-left text-text-muted transition-colors hover:border-accent hover:text-accent">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-alt">
            <Plus size={17} />
          </div>
          <p className="text-sm font-semibold">Criar workspace</p>
        </button>
      </div>
    </Sheet>
  )
}
