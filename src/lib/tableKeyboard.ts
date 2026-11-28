import type { KeyboardEvent } from 'react'

// --- Navegação pelo teclado entre células (como planilha) ---
// Cada célula de dados é um <td data-cell="linha:coluna">. Tab vai para a
// célula da direita (Shift+Tab, esquerda; no fim da linha, pula para a
// próxima) e Enter vai para a de baixo. Texto e número já abrem em edição.
export type CellMove = 'right' | 'left' | 'down'

export function moveFromCell(from: Element, move: CellMove) {
  const cell = from.closest<HTMLElement>('td[data-cell]')
  const table = cell?.closest('table')
  if (!cell || !table) return
  const [row, col] = cell.dataset.cell!.split(':').map(Number) as [number, number]
  const columns = cell.parentElement!.querySelectorAll('td[data-cell]').length
  const rows = table.querySelectorAll('tbody tr').length
  let target: [number, number]
  if (move === 'down') target = [row + 1, col]
  else if (move === 'right') target = col + 1 < columns ? [row, col + 1] : [row + 1, 0]
  else target = col > 0 ? [row, col - 1] : [row - 1, columns - 1]
  if (target[0] < 0 || target[0] >= rows) return
  // Espera a célula atual sair do modo edição antes de abrir a próxima.
  requestAnimationFrame(() => {
    const next = table.querySelector<HTMLElement>(`td[data-cell="${target[0]}:${target[1]}"]`)
    const edit = next?.querySelector<HTMLElement>('[data-cell-edit]')
    if (edit) edit.click()
    else next?.querySelector<HTMLElement>('button')?.focus()
  })
}

// Tecla de navegação (Tab, Shift+Tab, Enter sem Shift) ou null.
export function cellMoveFor(event: KeyboardEvent): CellMove | null {
  if (event.nativeEvent.isComposing) return null
  if (event.key === 'Tab') return event.shiftKey ? 'left' : 'right'
  if (event.key === 'Enter' && !event.shiftKey) return 'down'
  return null
}
