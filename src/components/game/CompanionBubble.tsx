import { MessageCircleReply, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { CompanionAction, CompanionMessage } from '@/lib/companionLines'
import { cn } from '@/lib/utils'

interface CompanionBubbleProps {
  message: CompanionMessage
  onAction?: (action: CompanionAction) => void
  onClose?: () => void
  // "Agora não": o companheiro tira um cochilo e vai embora.
  onSnooze?: () => void
  // Abre a conversa ali mesmo (só para quem tem a conversa liberada).
  onReply?: () => void
  // Lado do rabinho do balão, apontando para o companheiro.
  tail?: 'down' | 'up' | 'none'
  className?: string
}

// Balão de fala no estilo do Inku: cartão creme com rabinho, texto na fonte pixelada.
export function CompanionBubble({ message, onAction, onClose, onSnooze, onReply, tail = 'down', className }: CompanionBubbleProps) {
  return (
    <div role="status" aria-live="polite" data-tail={tail === 'none' ? undefined : tail} className={cn('speech-bubble rounded-2xl p-3.5 shadow-lg', className)}>
      {(onClose || onReply) && (
        <div className="absolute right-1 top-1 flex">
          {onReply && (
            <button
              type="button"
              onClick={onReply}
              aria-label="Responder"
              title="Responder"
              data-companion-reply
              className="flex h-9 w-9 items-center justify-center rounded-full text-text-faint transition-colors hover:text-accent"
            >
              <MessageCircleReply size={16} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="flex h-9 w-9 items-center justify-center rounded-full text-text-faint transition-colors hover:text-accent"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}
      <p className={cn('font-pixel text-[15px] leading-snug text-text', onReply && onClose ? 'pr-16' : (onClose || onReply) && 'pr-7')}>{message.text}</p>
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
