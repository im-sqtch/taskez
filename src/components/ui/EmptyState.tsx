import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
  // Compacto: ícone menor ao lado do texto, para seções dentro de um card
  // (ex.: "Meus contatos"), onde o vazio não precisa ocupar a tela.
  compact?: boolean
}

export function EmptyState({ icon, title, description, action, compact }: EmptyStateProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className="ui-empty-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-text-faint">
          {icon}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-sm font-semibold text-text">{title}</p>
          {description && <p className="text-xs text-text-muted">{description}</p>}
        </div>
        {action}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <div className="ui-empty-icon flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-alt text-text-faint">
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-text">{title}</p>
        {description && <p className="max-w-64 text-sm text-text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}
