import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react'

interface DraftInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string
  // Chamado uma vez ao concluir (sair do campo, Enter ou fechar), só se mudou.
  onCommit: (value: string) => void
}

// Campo que guarda o texto digitado só localmente enquanto está em edição e
// salva ao concluir. Salvar a cada tecla mandava uma escrita por letra ao
// Supabase, e os ecos do tempo real (com valores mais antigos) voltavam fora
// de ordem e apagavam letras recém-digitadas.
export function DraftInput({ value, onCommit, onFocus, onBlur, onKeyDown, ...props }: DraftInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const pending = useRef<{ draft: string | null; value: string; onCommit: (value: string) => void }>({ draft, value, onCommit })
  useLayoutEffect(() => {
    pending.current = { draft, value, onCommit }
  })

  function commit() {
    const { draft: text, value: current, onCommit: save } = pending.current
    pending.current.draft = null
    setDraft(null)
    if (text !== null && text !== current) save(text)
  }

  // Fechar o menu ou a tela com o campo aberto também salva.
  useEffect(() => () => {
    const { draft: text, value: current, onCommit: save } = pending.current
    if (text !== null && text !== current) save(text)
  }, [])

  return (
    <input
      {...props}
      value={draft ?? value}
      onFocus={(event) => { setDraft(value); onFocus?.(event) }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => { commit(); onBlur?.(event) }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) commit()
        onKeyDown?.(event)
      }}
    />
  )
}
