import { Calendar, CircleCheck, CircleDollarSign, Hash, Link2, List, Paperclip, Tags, Type, User, Wallet, type LucideIcon } from 'lucide-react'
import type { TableColumnType } from '@/types'

// Ícone de cada tipo de coluna (cabeçalho, menu da coluna e "Ordenar por").
export const COLUMN_ICONS: Record<TableColumnType, LucideIcon> = {
  text: Type,
  number: Hash,
  usd: CircleDollarSign,
  brl: Wallet,
  select: List,
  multiSelect: Tags,
  date: Calendar,
  person: User,
  files: Paperclip,
  checkbox: CircleCheck,
  link: Link2,
}
