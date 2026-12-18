import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { parseMentions } from '@/lib/mentions'
import { splitTextLinks, toLinkHref } from '@/lib/textLinks'
import type { MentionEntity } from '@/lib/mentions'
import { useMentionEntities } from '@/components/ui/useMentionAutocomplete'

interface MentionTextProps {
  text: string
  workspaceId: string | undefined
  // Dentro do balão do próprio autor no chat o fundo já é a cor de destaque, e
  // a pílula padrão ficaria sem contraste.
  variant?: 'default' | 'onAccent'
}

// Renderiza o texto salvo destacando as menções e deixando os links clicáveis
// (`[Nome](url)` mostra só o nome). Não usa nenhum elemento de bloco: quem chama
// controla o wrapper (e o `whitespace-pre-wrap`).
export function MentionText({ text, workspaceId, variant = 'default' }: MentionTextProps) {
  return (
    <>
      {splitTextLinks(text).map((part, index) =>
        part.kind === 'text' ? (
          <MentionSegments key={index} text={part.value} workspaceId={workspaceId} variant={variant} />
        ) : (
          <a
            key={index}
            href={toLinkHref(part.url)}
            target="_blank"
            rel="noopener noreferrer"
            title={part.url}
            // Linhas e cards em volta costumam abrir algo ao clicar.
            onClick={(event) => event.stopPropagation()}
            className={cn(
              'underline underline-offset-2',
              part.label ? 'break-words' : 'break-all',
              variant === 'onAccent' ? 'text-white decoration-white/60' : 'text-accent decoration-accent/40 hover:decoration-accent',
            )}
          >
            {part.label ?? part.url}
          </a>
        ),
      )}
    </>
  )
}

function MentionSegments({ text, workspaceId, variant = 'default' }: MentionTextProps) {
  const entities = useMentionEntities(workspaceId)
  const navigate = useNavigate()
  const segments = parseMentions(text, entities)

  function targetFor(entity: MentionEntity) {
    if (entity.type === 'project') return `/projects/${entity.id}`
    if (entity.type === 'task') return `/tasks/${entity.id}`
    return undefined
  }

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === 'text') return <span key={index}>{segment.value}</span>

        const target = targetFor(segment.entity)
        const className = cn(
          'rounded px-1 font-medium',
          variant === 'onAccent' ? 'bg-white/25 text-white' : 'bg-accent-soft text-accent',
          target && 'cursor-pointer',
        )

        if (!target) {
          return (
            <span key={index} className={className}>
              @{segment.label}
            </span>
          )
        }

        return (
          <span
            key={index}
            role="button"
            tabIndex={0}
            onClick={() => navigate(target)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                navigate(target)
              }
            }}
            className={className}
          >
            @{segment.label}
          </span>
        )
      })}
    </>
  )
}
