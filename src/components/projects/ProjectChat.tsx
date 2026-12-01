import { MessageCircle } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { MentionText } from '@/components/ui/MentionText'
import { MessageComposer } from '@/components/ui/MessageComposer'
import { ReactionControl } from '@/components/ui/ReactionControl'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { useDataStore, useWorkspaceTeam } from '@/store/dataStore'

// Distância mínima entre a caixa de mensagem e o fundo da tela (ou a barra
// inferior no celular): pelo menos a altura da própria caixa.
const COMPOSER_GAP = 48

// Painel que rola o chat: no desktop, o painel de detalhe; no celular, a página.
function scrollerOf(el: HTMLElement): HTMLElement | null {
  if (!window.matchMedia('(min-width: 1024px)').matches) return null
  return el.closest<HTMLElement>('[data-scroll-pane]')
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function ProjectChat({ projectId }: { projectId: string }) {
  const allMessages = useDataStore((s) => s.chatMessages)
  const reactions = useDataStore((s) => s.reactions)
  const toggleReaction = useDataStore((s) => s.toggleReaction)
  const currentUserId = useAuthStore((s) => s.currentUserId)
  const workspaceId = useDataStore((s) => s.projects.find((p) => p.id === projectId)?.workspaceId)
  const team = useWorkspaceTeam()
  const addChatMessage = useDataStore((s) => s.addChatMessage)
  const currentUser = useAuthStore((s) => s.currentUser())
  const [text, setText] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const [minHeight, setMinHeight] = useState<number>()

  const messages = allMessages.filter((m) => m.projectId === projectId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const selfId = team.find((m) => m.isSelf)?.id

  // Estica o chat até o fundo da tela para a caixa de mensagem ficar embaixo,
  // a COMPOSER_GAP do fundo (ou da barra inferior no celular), mesmo com
  // poucas mensagens.
  useLayoutEffect(() => {
    function measure() {
      const el = rootRef.current
      if (!el) return
      const scroller = scrollerOf(el)
      const top = scroller
        ? el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
        : el.getBoundingClientRect().top + window.scrollY
      const viewport = scroller ? scroller.clientHeight : window.innerHeight
      const tabBar = scroller ? null : document.querySelector('[data-tab-bar]')
      const bottomBar = tabBar ? window.innerHeight - tabBar.getBoundingClientRect().top : 0
      setMinHeight(Math.max(0, viewport - top - bottomBar - COMPOSER_GAP))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  // Rola até a última mensagem: no desktop, o painel de detalhe; no celular, a
  // página (o AppShell reserva espaço embaixo para a tab bar fixa).
  useEffect(() => {
    const scroller = rootRef.current ? scrollerOf(rootRef.current) : null
    if (scroller) scroller.scrollTo({ top: scroller.scrollHeight })
    else window.scrollTo({ top: document.body.scrollHeight })
  }, [messages.length])

  function isOwnMessage(authorId: string | null) {
    return authorId !== null && (authorId === currentUser?.id || authorId === selfId)
  }

  // authorId null = quem escreveu já foi removido da equipe; a mensagem
  // sobrevive (ver migration chat_author on delete set null) com um autor
  // genérico em vez de sumir do histórico.
  function authorFor(authorId: string | null): { name: string; avatarColor: string; avatarUrl?: string } {
    if (isOwnMessage(authorId) && currentUser) {
      return { name: currentUser.name, avatarColor: currentUser.avatarColor, avatarUrl: currentUser.avatarUrl }
    }
    const member = authorId ? team.find((m) => m.id === authorId) : undefined
    return member ? { name: member.name, avatarColor: member.avatarColor, avatarUrl: member.avatarUrl } : { name: 'Ex-membro', avatarColor: '#62667A' }
  }

  function handleSend() {
    if (!text.trim() || !currentUser || !selfId) return
    addChatMessage(projectId, selfId, text.trim())
    setText('')
  }

  return (
    <div ref={rootRef} className="flex min-w-0 flex-col gap-3" style={{ minHeight }}>
      {messages.length === 0 ? (
        <EmptyState icon={<MessageCircle size={22} />} title="Nenhuma mensagem ainda" description="Converse com a equipe deste projeto." />
      ) : (
        <div className="flex flex-col gap-3">
          {messages.map((m) => {
            const own = isOwnMessage(m.authorId)
            const author = authorFor(m.authorId)
            return (
              <div key={m.id} className={cn('flex min-w-0 items-end gap-2', own && 'flex-row-reverse')}>
                <Avatar name={author.name} color={author.avatarColor} src={author.avatarUrl} size="xs" />
                <div className={cn('flex min-w-0 max-w-[75%] flex-col gap-0.5', own && 'items-end')}>
                  {!own && <span className="px-1 text-[11px] font-medium text-text-faint">{author.name.split(' ')[0]}</span>}
                  <ReactionControl
                    reactions={reactions.filter((reaction) => reaction.chatMessageId === m.id)}
                    currentUserId={currentUserId}
                    onReact={(emoji) => toggleReaction({ chatMessageId: m.id }, emoji)}
                    align={own ? 'right' : 'left'}
                  >
                    <div
                      className={cn(
                        // whitespace-pre-wrap preserva as quebras de linha digitadas;
                        // break-words evita que uma palavra/URL longa estoure o balão.
                        'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm',
                        own ? 'rounded-br-sm bg-accent text-white' : 'rounded-bl-sm bg-surface text-text',
                      )}
                    >
                      <MentionText text={m.text} workspaceId={workspaceId} variant={own ? 'onAccent' : 'default'} />
                    </div>
                  </ReactionControl>
                  <span className="px-1 text-[10px] text-text-faint">{formatTime(m.createdAt)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-auto">
        <MessageComposer
          value={text}
        onChange={setText}
          onSubmit={handleSend}
          placeholder="Escreva uma mensagem... Use @ para mencionar"
          sendLabel="Enviar mensagem"
          workspaceId={workspaceId}
        />
      </div>
    </div>
  )
}
