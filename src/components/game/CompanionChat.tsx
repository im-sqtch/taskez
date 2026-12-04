import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { MessageComposer } from '@/components/ui/MessageComposer'
import { dateKey } from '@/lib/calendar'
import { COMPANIONS } from '@/lib/companionSprites'
import { levelForXp, levelName } from '@/lib/game'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { confirmAction } from '@/store/confirmStore'
import { useGameStore } from '@/store/gameStore'

// Conversa livre com o companheiro (IA, Edge Function companion-chat). Ele vê
// as tarefas e responde na personalidade dele. A conversa fica salva na conta
// (game_companion_chat). Só aparece para contas com a conversa liberada.

interface ChatMessage {
  id: string
  role: 'user' | 'companion'
  text: string
}

const SUGGESTIONS = ['O que faço agora?', 'Como está meu dia?', 'Me ajuda a priorizar a semana']

export function CompanionChat() {
  const userId = useAuthStore((s) => s.currentUserId)
  const firstName = useAuthStore((s) => s.currentUser()?.name.split(' ')[0] ?? '')
  const profile = useGameStore((s) => s.profile)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const name = COMPANIONS[profile?.avatar ?? 'broto'].name

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void supabase
      .from('game_companion_chat')
      .select('id, role, text')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (!cancelled && data) setMessages((data as ChatMessage[]).reverse())
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Sempre mostra a última fala.
  useEffect(() => {
    const element = list.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages.length, pending])

  async function send(text = draft) {
    const message = text.trim()
    if (!message || pending || !profile) return
    const temp: ChatMessage = { id: `temp-${crypto.randomUUID()}`, role: 'user', text: message }
    setMessages((current) => [...current, temp])
    setDraft('')
    setError('')
    setPending(true)
    const now = new Date()
    const level = levelForXp(profile.xp)
    const { data, error: invokeError } = await supabase.functions.invoke('companion-chat', {
      body: {
        message,
        today: dateKey(now),
        localNow: now.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        firstName,
        level,
        levelName: levelName(level),
      },
    })
    setPending(false)
    const saved = (data?.messages ?? []) as ChatMessage[]
    if (invokeError || !data?.reply) {
      setMessages((current) => current.filter((item) => item.id !== temp.id))
      setDraft(message)
      setError(`${name} não conseguiu responder agora. Tente de novo em instantes.`)
      return
    }
    setMessages((current) => [
      ...current.filter((item) => item.id !== temp.id),
      ...(saved.length === 2 ? saved : [temp, { id: `reply-${crypto.randomUUID()}`, role: 'companion' as const, text: data.reply as string }]),
    ])
  }

  function clear() {
    if (!userId) return
    confirmAction({
      title: 'Apagar a conversa?',
      description: `${name} esquece tudo o que foi dito até agora.`,
      confirmLabel: 'Apagar',
      onConfirm: async () => {
        await supabase.from('game_companion_chat').delete().eq('user_id', userId)
        setMessages([])
      },
    })
  }

  return (
    <Card className="flex flex-col gap-3" data-companion-chat>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-text">Conversar com {name}</h3>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={clear}
            aria-label="Apagar conversa"
            title="Apagar conversa"
            className="flex h-9 w-9 items-center justify-center rounded-full text-text-faint transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
      <div ref={list} className="flex max-h-[420px] flex-col gap-2 overflow-y-auto overscroll-contain" aria-live="polite">
        {messages.length === 0 && !pending && (
          <>
            <p className="text-sm text-text-muted">Pergunte o que quiser: o que fazer agora, como dividir uma tarefa ou como foi o seu dia. {name} vê as suas tarefas.</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="rounded-full bg-surface-alt px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:text-accent"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </>
        )}
        {messages.map((item) => (
          <p
            key={item.id}
            data-chat-role={item.role}
            className={cn(
              'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm',
              item.role === 'user' ? 'self-end bg-accent text-white' : 'self-start bg-surface-alt text-text',
            )}
          >
            {item.text}
          </p>
        ))}
        {pending && <p className="self-start text-xs text-text-faint">{name} está pensando…</p>}
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <MessageComposer value={draft} onChange={setDraft} onSubmit={() => void send()} placeholder={`Fale com ${name}…`} />
    </Card>
  )
}
