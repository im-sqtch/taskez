import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { CompanionAction, CompanionMessage } from '@/lib/companionLines'
import { cn } from '@/lib/utils'

interface CompanionBubbleProps {
  message: CompanionMessage
  onAction?: (action: CompanionAction) => void
  onClose?: () => void
  // "Agora não": o companheiro tira um cochilo e vai embora.
  onSnooze?: () => void
  className?: string
}

// Balão de fala no estilo do Inku: cartão creme com rabinho, texto na fonte pixelada.
export function CompanionBubble({ message, onAction, onClose, onSnooze, className }: CompanionBubbleProps) {
  return (
    <div role="status" aria-live="polite" className={cn('ui-card relative rounded-xl border border-border bg-surface p-3.5 shadow-lg', className)}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full text-text-faint transition-colors hover:text-accent"
        >
          <X size={15} />
        </button>
      )}
      <p className={cn('font-pixel text-[15px] leading-snug text-text', onClose && 'pr-7')}>{message.text}</p>
      {(message.actions.length > 0 || onSnooze) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {message.actions.map((action) => (
            <Button key={`${action.kind}-${action.label}`} size="sm" variant={action === message.actions[0] ? 'primary' : 'secondary'} onClick={() => onAction?.(action)}>
              {action.label}
            </Button>
          ))}
          {onSnooze && (
            <Button size="sm" variant="ghost" onClick={onSnooze}>
              Agora não
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
