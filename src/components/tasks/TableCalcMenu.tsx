import { Ban, Check, ChevronLeft, Hash, Percent, Sigma } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { CALC_LABELS, calcGroups, validCalc } from '@/lib/tableCalc'
import { columnType } from '@/lib/taskTables'
import { cn } from '@/lib/utils'
import type { TableCalc, TableColumn } from '@/types'

interface TableCalcMenuProps {
  column: TableColumn
  // Resultado já formatado (null sem cálculo).
  result: string | null
  onChange: (calc: TableCalc | undefined) => void
}

// Rodapé da coluna, como no Notion: sem cálculo, "Calcular" aparece ao passar
// o mouse (no toque, fica sempre visível); com cálculo, mostra o rótulo curto
// e o valor. Clicar abre o menu com Contar, Porcentagem e Mais opções.
export function TableCalcMenu({ column, result, onChange }: TableCalcMenuProps) {
  const calc = validCalc(column)
  return (
    <DropdownMenu
      label={`Calcular ${column.title}`}
      align="right"
      blockTrigger
      renderTrigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={calc ? `Cálculo de ${column.title}: ${CALC_LABELS[calc].short} ${result}` : `Calcular ${column.title}`}
          className={cn(
            'flex min-h-11 w-full min-w-0 items-center justify-end gap-1.5 rounded-md px-2 text-right transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent lg:min-h-9',
            !calc && !open && 'opacity-0 group-hover/calc:opacity-100 [@media(hover:none)]:opacity-100',
          )}
        >
          {calc ? (
            <>
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-text-faint">{CALC_LABELS[calc].short}</span>
              <span className="min-w-0 truncate text-sm tabular-nums text-text-muted">{result}</span>
            </>
          ) : (
            <span className="truncate text-sm text-text-faint">Calcular</span>
          )}
        </button>
      )}
    >
      {(close) => <CalcPanel column={column} current={calc} onPick={(next) => { close(); onChange(next) }} />}
    </DropdownMenu>
  )
}

function CalcPanel({ column, current, onPick }: { column: TableColumn; current: TableCalc | undefined; onPick: (calc: TableCalc | undefined) => void }) {
  const groups = calcGroups(columnType(column))
  const [view, setView] = useState<'main' | keyof typeof groups>('main')

  if (view !== 'main') {
    return (
      <>
        <MenuItem icon={<ChevronLeft size={14} />} label="Voltar" onClick={() => setView('main')} />
        {groups[view].map((item) => (
          <MenuItem key={item} icon={current === item ? <Check size={14} /> : <span />} label={CALC_LABELS[item].menu} selected={current === item} onClick={() => onPick(item)} />
        ))}
      </>
    )
  }

  const submenu = (key: keyof typeof groups, label: string, icon: ReactNode) => (
    <MenuItem icon={icon} label={label} submenu selected={(current !== undefined && groups[key].includes(current)) || undefined} onClick={() => setView(key)} />
  )

  return (
    <>
      <MenuItem icon={<Ban size={14} />} label="Nenhum" selected={!current} onClick={() => onPick(undefined)} />
      {submenu('count', 'Contar', <Hash size={14} />)}
      {submenu('percent', 'Porcentagem', <Percent size={14} />)}
      {groups.more.length > 0 && submenu('more', 'Mais opções', <Sigma size={14} />)}
    </>
  )
}
