import { Circle, CircleCheck, CircleX } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { DropdownMenu, MenuItem } from '@/components/ui/DropdownMenu'
import { hapticTap } from '@/lib/haptics'
import { cn } from '@/lib/utils'
import type { CompletionState } from '@/types'

// Tempo segurando o dedo para abrir o menu no celular.
const LONG_PRESS_MS = 450
// Mexer o dedo mais que isso cancela (é rolagem, não toque longo).
const MOVE_TOLERANCE = 10

interface CompletionButtonProps {
  state: CompletionState
  // Clique ou toque simples: pendente <-> concluída.
  onToggle: () => void
  // Escolha no menu (botão direito no desktop, segurar o dedo no celular).
  onSelect: (state: CompletionState) => void
  // Nome do item (ex.: título da tarefa), para o nome do menu.
  label: string
  // Nome do botão (padrão: "Alternar conclusão").
  ariaLabel?: string
  className?: string
  children: ReactNode
}

// Círculo de conclusão de tarefas, subtarefas e checkboxes das tabelas. O clique só alterna entre
// pendente e concluída; "Não cumprida" (X) fica no menu, para chegar nela sem
// concluir a tarefa no meio do caminho.
export function CompletionButton({ state, onToggle, onSelect, label, ariaLabel = 'Alternar conclusão', className, children }: CompletionButtonProps) {
  const timer = useRef<number | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const longPressed = useRef(false)

  function cancelPress() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    start.current = null
  }

  return (
    <DropdownMenu
      label={`Conclusão de ${label}`}
      renderTrigger={({ open, toggle }) => {
        const openMenu = () => { if (!open) toggle() }
        return (
          <button
            type="button"
            aria-label={ariaLabel}
            aria-haspopup="menu"
            aria-expanded={open}
            title="Clique para concluir. Botão direito: mais opções."
            onClick={() => {
              // O toque longo já abriu o menu: o "clique" ao soltar o dedo não conta.
              if (longPressed.current) {
                longPressed.current = false
                return
              }
              onToggle()
            }}
            onContextMenu={(event) => {
              event.preventDefault()
              openMenu()
            }}
            onTouchStart={(event) => {
              longPressed.current = false
              const touch = event.touches[0]
              start.current = touch ? { x: touch.clientX, y: touch.clientY } : null
              timer.current = window.setTimeout(() => {
                timer.current = null
                longPressed.current = true
                hapticTap()
                openMenu()
              }, LONG_PRESS_MS)
            }}
            onTouchMove={(event) => {
              const touch = event.touches[0]
              if (start.current && touch && Math.hypot(touch.clientX - start.current.x, touch.clientY - start.current.y) > MOVE_TOLERANCE) cancelPress()
            }}
            onTouchEnd={cancelPress}
            onTouchCancel={cancelPress}
            className={cn('flex shrink-0 select-none touch-manipulation transition-colors [-webkit-touch-callout:none]', className)}
          >
            {children}
          </button>
        )
      }}
    >
      {(close) => (
        <>
          <MenuItem icon={<CircleCheck size={14} className="text-success" />} label="Concluída" selected={state === 'done'} onClick={() => { close(); onSelect('done') }} />
          <MenuItem icon={<CircleX size={14} className="text-danger" />} label="Não cumprida" selected={state === 'not_fulfilled'} onClick={() => { close(); onSelect('not_fulfilled') }} />
          <MenuItem icon={<Circle size={14} />} label="Pendente" selected={state === 'pending'} onClick={() => { close(); onSelect('pending') }} />
        </>
      )}
    </DropdownMenu>
  )
}
