// Cálculos do rodapé das colunas das tabelas, no estilo do Notion. Cada tipo
// de coluna tem as suas funções (ver calcGroups). Funções puras.
import { asList, columnType, formatDateKey, formatNumber, isEmptyCell, isListType } from './taskTables.ts'
import type { TableCalc, TableCellValue, TableColumn, TableColumnType } from '@/types'

export interface CalcGroups {
  count: TableCalc[]
  percent: TableCalc[]
  more: TableCalc[]
}

// Rótulo no menu e rótulo curto do resultado (mostrado em maiúsculas).
export const CALC_LABELS: Record<TableCalc, { menu: string; short: string }> = {
  countAll: { menu: 'Contar todas', short: 'Contagem' },
  countValues: { menu: 'Contar valores', short: 'Valores' },
  countUnique: { menu: 'Contar valores únicos', short: 'Únicos' },
  countEmpty: { menu: 'Contar vazios', short: 'Vazios' },
  countNotEmpty: { menu: 'Contar não vazios', short: 'Não vazios' },
  percentEmpty: { menu: 'Vazios', short: 'Vazios' },
  percentNotEmpty: { menu: 'Não vazios', short: 'Não vazios' },
  sum: { menu: 'Soma', short: 'Soma' },
  average: { menu: 'Média', short: 'Média' },
  median: { menu: 'Mediana', short: 'Mediana' },
  min: { menu: 'Mínimo', short: 'Mín' },
  max: { menu: 'Máximo', short: 'Máx' },
  range: { menu: 'Intervalo', short: 'Intervalo' },
  earliest: { menu: 'Data mais antiga', short: 'Mais antiga' },
  latest: { menu: 'Data mais recente', short: 'Mais recente' },
  dateRange: { menu: 'Intervalo de datas', short: 'Intervalo' },
  checked: { menu: 'Marcados (✓)', short: 'Marcados' },
  failed: { menu: 'Com X', short: 'Com X' },
  unchecked: { menu: 'Desmarcados', short: 'Desmarcados' },
  percentChecked: { menu: 'Marcados (✓)', short: 'Marcados' },
  percentFailed: { menu: 'Com X', short: 'Com X' },
  percentUnchecked: { menu: 'Desmarcados', short: 'Desmarcados' },
}

const PERCENT_CALCS = new Set<TableCalc>(['percentEmpty', 'percentNotEmpty', 'percentChecked', 'percentFailed', 'percentUnchecked'])

export function isPercentCalc(calc: TableCalc) {
  return PERCENT_CALCS.has(calc)
}

export function calcGroups(type: TableColumnType): CalcGroups {
  if (type === 'checkbox') {
    return { count: ['countAll', 'checked', 'failed', 'unchecked'], percent: ['percentChecked', 'percentFailed', 'percentUnchecked'], more: [] }
  }
  const base: CalcGroups = {
    count: ['countAll', 'countValues', 'countUnique', 'countEmpty', 'countNotEmpty'],
    percent: ['percentEmpty', 'percentNotEmpty'],
    more: [],
  }
  if (type === 'number' || type === 'usd' || type === 'brl') base.more = ['sum', 'average', 'median', 'min', 'max', 'range']
  if (type === 'date') base.more = ['earliest', 'latest', 'dateRange']
  return base
}

// O cálculo salvo ainda vale para o tipo atual da coluna?
export function validCalc(column: TableColumn): TableCalc | undefined {
  const calc = column.calc
  if (!calc) return undefined
  const groups = calcGroups(columnType(column))
  return [...groups.count, ...groups.percent, ...groups.more].includes(calc) ? calc : undefined
}

const integer = (value: number) => new Intl.NumberFormat('pt-BR').format(value)

function percent(part: number, total: number) {
  if (total === 0) return '0%'
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format((part / total) * 100)}%`
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

// Resultado formatado do cálculo da coluna (ou null, sem cálculo).
export function computeCalc(column: TableColumn, values: (TableCellValue | undefined)[]): string | null {
  const calc = validCalc(column)
  if (!calc) return null
  const type = columnType(column)
  const total = values.length
  const empty = values.filter((value) => isEmptyCell(value)).length
  const filled = total - empty

  if (type === 'checkbox') {
    const count = (state: string) => values.filter((value) => (Array.isArray(value) ? '' : value ?? '') === state).length
    switch (calc) {
      case 'countAll': return integer(total)
      case 'checked': return integer(count('done'))
      case 'failed': return integer(count('failed'))
      case 'unchecked': return integer(count(''))
      case 'percentChecked': return percent(count('done'), total)
      case 'percentFailed': return percent(count('failed'), total)
      case 'percentUnchecked': return percent(count(''), total)
    }
  }

  const items = values.flatMap((value) => (isEmptyCell(value) ? [] : isListType(type) ? asList(value) : [String(value).trim()]))
  switch (calc) {
    case 'countAll': return integer(total)
    case 'countValues': return integer(items.length)
    case 'countUnique': return integer(new Set(items.map((item) => item.toLocaleLowerCase('pt-BR'))).size)
    case 'countEmpty': return integer(empty)
    case 'countNotEmpty': return integer(filled)
    case 'percentEmpty': return percent(empty, total)
    case 'percentNotEmpty': return percent(filled, total)
  }

  if (type === 'date') {
    const days = items.filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item)).sort()
    if (days.length === 0) return '—'
    const first = days[0]!
    const last = days[days.length - 1]!
    if (calc === 'earliest') return formatDateKey(first)
    if (calc === 'latest') return formatDateKey(last)
    const span = Math.round((Date.UTC(...ymd(last)) - Date.UTC(...ymd(first))) / 86_400_000)
    return span === 1 ? '1 dia' : `${integer(span)} dias`
  }

  const numbers = items.map(Number).filter(Number.isFinite)
  const format = (value: number) => formatNumber(type, String(round(value)))
  if (calc === 'sum') return format(numbers.reduce((acc, value) => acc + value, 0))
  if (numbers.length === 0) return '—'
  const sorted = [...numbers].sort((a, b) => a - b)
  switch (calc) {
    case 'average': return format(numbers.reduce((acc, value) => acc + value, 0) / numbers.length)
    case 'median': {
      const middle = Math.floor(sorted.length / 2)
      return format(sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2)
    }
    case 'min': return format(sorted[0]!)
    case 'max': return format(sorted[sorted.length - 1]!)
    case 'range': return format(sorted[sorted.length - 1]! - sorted[0]!)
  }
  return null
}

function ymd(key: string): [number, number, number] {
  const [year, month, day] = key.split('-').map(Number)
  return [year!, month! - 1, day!]
}
