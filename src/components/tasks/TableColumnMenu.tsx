import {
  ArrowDown, ArrowUp, GripVertical, ArrowLeft, ArrowLeftToLine, ArrowRight, ArrowRightToLine, CopyPlus, ChevronLeft, ChevronRight, List, Plus, Repeat, Trash2,
} from 'lucide-react'
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { COLUMN_ICONS } from '@/components/tasks/columnIcons'
import { DraftInput } from '@/components/ui/DraftInput'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { Sheet } from '@/components/ui/Sheet'
import { COLUMN_TYPES, OPTION_COLORS, columnType, columnTypeLabel } from '@/lib/taskTables'
import type { TableColumn, TableColumnType, TableSelectOption } from '@/types'

interface TableColumnMenuProps {
  column: TableColumn
  canMoveLeft: boolean
  canMoveRight: boolean
  onRename: (title: string) => void
  onChangeType: (type: TableColumnType) => void
  onMove: (delta: -1 | 1) => void
  onDelete: () => void
  onEditOptions: () => void
  onInsert: (side: -1 | 1) => void
  onDuplicate: () => void
  onToggleRecurrence: () => void
  // Coluna estreita: o cabeçalho mostra só o ícone do tipo.
  compact?: boolean
  // Ordenação ativa da tabela por esta coluna: seta ao lado do título.
  sorted?: 'asc' | 'desc'
  // Alça do arraste (dnd-kit): o próprio cabeçalho é arrastado para os lados.
  dragHandle?: { ref: (element: HTMLElement | null) => void; props: Record<string, unknown> }
}

// Cabeçalho da coluna: ao clicar, abre o menu para renomear, trocar o tipo,
// mover e excluir a coluna.
export function TableColumnMenu({ column, canMoveLeft, canMoveRight, onRename, onChangeType, onMove, onDelete, onEditOptions, onInsert, onDuplicate, onToggleRecurrence, compact, sorted, dragHandle }: TableColumnMenuProps) {
  const type = columnType(column)
  const Icon = COLUMN_ICONS[type]
  return (
    <DropdownMenu
      label={`Coluna ${column.title}`}
      blockTrigger
      renderTrigger={({ open, toggle }) => (
        <button
          ref={dragHandle?.ref}
          {...dragHandle?.props}
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Opções da coluna ${column.title || 'sem nome'}`}
          title={compact ? `${column.title || 'Sem nome'} · clique para editar · arraste para mover` : 'Clique para editar · arraste para mover'}
          className="flex min-h-11 w-full cursor-pointer items-center gap-1.5 px-2 text-left text-[13px] font-medium text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-accent lg:min-h-9"
        >
          {/* Checkbox estreita: o ícone fica no mesmo eixo dos checkboxes das linhas (botão h-7 w-7). */}
          {compact && type === 'checkbox'
            ? <span className="flex w-7 shrink-0 justify-center"><Icon size={14} className="text-text-faint" /></span>
            : <Icon size={14} className="shrink-0 text-text-faint" />}
          {!compact && <span className="min-w-0 flex-1 truncate">{column.title || 'Sem nome'}</span>}
          {!compact && sorted && (sorted === 'asc'
            ? <ArrowUp size={13} className="shrink-0 text-accent" aria-label="Ordem crescente" />
            : <ArrowDown size={13} className="shrink-0 text-accent" aria-label="Ordem decrescente" />)}
        </button>
      )}
    >
      {(close) => (
        <ColumnMenuPanel
          column={column}
          canMoveLeft={canMoveLeft}
          canMoveRight={canMoveRight}
          onRename={onRename}
          onChangeType={(next) => { close(); onChangeType(next) }}
          onMove={onMove}
          onDelete={() => { close(); onDelete() }}
          onEditOptions={() => { close(); onEditOptions() }}
          onInsert={(side) => { close(); onInsert(side) }}
          onDuplicate={() => { close(); onDuplicate() }}
          onToggleRecurrence={onToggleRecurrence}
          onDone={close}
        />
      )}
    </DropdownMenu>
  )
}

function ColumnMenuPanel({ column, canMoveLeft, canMoveRight, onRename, onChangeType, onMove, onDelete, onEditOptions, onInsert, onDuplicate, onToggleRecurrence, onDone }: TableColumnMenuProps & { onDone: () => void }) {
  const [view, setView] = useState<'main' | 'type'>('main')
  const type = columnType(column)
  const TypeIcon = COLUMN_ICONS[type]

  if (view === 'type') {
    return (
      <>
        <MenuItem icon={<ChevronLeft size={14} />} label="Voltar" onClick={() => setView('main')} />
        {COLUMN_TYPES.map((item) => {
          const ItemIcon = COLUMN_ICONS[item.type]
          return <MenuItem key={item.type} icon={<ItemIcon size={14} />} label={item.label} selected={item.type === type} onClick={() => onChangeType(item.type)} />
        })}
      </>
    )
  }

  return (
    <>
      <DraftInput
        value={column.title}
        onCommit={onRename}
        onKeyDown={(event) => { if (event.key === 'Enter') onDone() }}
        placeholder="Nome da coluna"
        aria-label="Nome da coluna"
        className="mb-1 h-10 w-full rounded-xl border border-border bg-base px-3 text-sm font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-faint focus:border-accent"
      />
      <MenuItem
        icon={<TypeIcon size={14} />}
        label={<span className="flex items-center gap-1">Tipo: {columnTypeLabel(type)} <ChevronRight size={14} className="text-text-faint" /></span>}
        onClick={() => setView('type')}
      />
      {(type === 'select' || type === 'multiSelect') && <MenuItem icon={<List size={14} />} label="Editar opções" onClick={onEditOptions} />}
      {type === 'checkbox' && (
        <MenuItem
          icon={<Repeat size={14} />}
          label={column.recurrence === 'clear' ? 'Recorrência: desmarcado' : 'Recorrência: manter marcado'}
          onClick={onToggleRecurrence}
        />
      )}
      <MenuItem icon={<ArrowLeftToLine size={14} />} label="Inserir à esquerda" onClick={() => onInsert(-1)} />
      <MenuItem icon={<ArrowRightToLine size={14} />} label="Inserir à direita" onClick={() => onInsert(1)} />
      <MenuItem icon={<CopyPlus size={14} />} label="Duplicar coluna" onClick={onDuplicate} />
      {canMoveLeft && <MenuItem icon={<ArrowLeft size={14} />} label="Mover para a esquerda" onClick={() => onMove(-1)} />}
      {canMoveRight && <MenuItem icon={<ArrowRight size={14} />} label="Mover para a direita" onClick={() => onMove(1)} />}
      <MenuItem icon={<Trash2 size={14} />} label="Excluir coluna" danger onClick={onDelete} />
    </>
  )
}

// Sheet para renomear, trocar a cor e excluir as opções de um select.
export function SelectOptionsSheet({ column, open, onClose, onChange, onDeleteOption }: {
  column: TableColumn | undefined
  open: boolean
  onClose: () => void
  onChange: (options: TableSelectOption[]) => void
  onDeleteOption: (optionId: string) => void
}) {
  const options = column?.options ?? []
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const update = (id: string, patch: Partial<TableSelectOption>) => onChange(options.map((option) => (option.id === id ? { ...option, ...patch } : option)))
  return (
    <Sheet open={open} onClose={onClose} title="Editar opções" subtitle={column?.title}>
      <div className="flex flex-col gap-2">
        {options.length === 0 && <p className="py-2 text-sm text-text-muted">Nenhuma opção ainda. Crie a primeira abaixo ou direto na célula.</p>}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return
            const from = options.findIndex((option) => option.id === active.id)
            const to = options.findIndex((option) => option.id === over.id)
            if (from >= 0 && to >= 0) onChange(arrayMove(options, from, to))
          }}
        >
          <SortableContext items={options.map((option) => option.id)} strategy={verticalListSortingStrategy}>
            {options.map((option) => (
              <SortableOption key={option.id} id={option.id} name={option.name}>
                <DropdownMenu
                  label="Cor da opção"
                  renderTrigger={({ open: menuOpen, toggle }) => (
                    <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`Cor de ${option.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-surface-alt">
                      <span className="h-4 w-4 rounded-full" style={{ backgroundColor: option.color }} />
                    </button>
                  )}
                >
                  {(close) => OPTION_COLORS.map((item) => (
                    <MenuItem
                      key={item.color}
                      icon={<span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: item.color }} />}
                      label={item.name}
                      selected={item.color === option.color}
                      onClick={() => { update(option.id, { color: item.color }); close() }}
                    />
                  ))}
                </DropdownMenu>
                <DraftInput
                  value={option.name}
                  onCommit={(name) => update(option.id, { name })}
                  aria-label="Nome da opção"
                  className="h-10 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-sm text-text outline-none focus:bg-base"
                />
                <button type="button" onClick={() => onDeleteOption(option.id)} aria-label={`Excluir opção ${option.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-faint hover:text-danger">
                  <Trash2 size={16} />
                </button>
              </SortableOption>
            ))}
          </SortableContext>
        </DndContext>
        <button
          type="button"
          onClick={() => onChange([...options, { id: crypto.randomUUID(), name: `Opção ${options.length + 1}`, color: OPTION_COLORS[options.length % OPTION_COLORS.length]!.color }])}
          className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-accent hover:bg-surface"
        >
          <Plus size={15} /> Nova opção
        </button>
      </div>
    </Sheet>
  )
}

// Linha de opção arrastável pela alça à esquerda (o resto da linha continua
// editável: cor, nome e excluir).
function SortableOption({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-center gap-1 rounded-xl bg-surface p-2 pl-1', isDragging && 'relative z-10 opacity-80 shadow-lg')}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Arrastar opção ${name}`}
        className="flex h-9 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-text-faint hover:text-accent active:cursor-grabbing"
      >
        <GripVertical size={16} />
      </button>
      {children}
    </div>
  )
}
