import { LoaderCircle, Mic, Square, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { MessageComposer } from '@/components/ui/MessageComposer'
import { applyCompanionAction, confirmationAnswer, needsConfirmation, type CompanionChatAction } from '@/lib/companionChatActions'
import { dateKey } from '@/lib/calendar'
import { COMPANIONS } from '@/lib/companionSprites'
import { levelForXp, levelName } from '@/lib/game'
import { supabase } from '@/lib/supabase'
import { canRecordAudio, MAX_RECORDING_SECONDS, useAudioRecorder, type RecordedAudio, type RecorderError } from '@/lib/useAudioRecorder'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { useDataStore } from '@/store/dataStore'
import { confirmAction } from '@/store/confirmStore'
import { useGameStore } from '@/store/gameStore'

// Conversa livre com o companheiro (IA, Edge Function companion-chat). Ele vê
// as tarefas e responde na personalidade dele. A conversa fica salva na conta
// (game_companion_chat). Só aparece para contas com a conversa liberada.
// O microfone grava um áudio que a mesma função transcreve (Gemini); o texto
// entra no campo para a pessoa revisar antes de enviar.
// O companheiro também cria na hora e, depois do "Confirmar" (botão ou um "sim"
// digitado), edita e manda para a lixeira tarefas e projetos do workspace atual.

interface ChatMessage {
  id: string
  role: 'user' | 'companion'
  text: string
  // Edição ou exclusão esperando o "Confirmar".
  pendingAction?: CompanionChatAction
}

const SUGGESTIONS = ['O que faço agora?', 'Como está meu dia?', 'Me ajuda a priorizar a semana']

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

// Estado e envio da conversa, usado no cartão da tela do companheiro e no
// balão que aparece sozinho (este começa vazio, sem o histórico).
export function useCompanionConversation(loadHistory = true) {
  const userId = useAuthStore((s) => s.currentUserId)
  const firstName = useAuthStore((s) => s.currentUser()?.name.split(' ')[0] ?? '')
  const profile = useGameStore((s) => s.profile)
  const workspaceId = useDataStore((s) => s.currentWorkspaceId)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  const [canRecord] = useState(canRecordAudio)
  const model = profile?.avatar ?? 'broto'
  const name = COMPANIONS[model].name
  const recorder = useAudioRecorder(transcribe, recorderFailed)

  async function transcribe({ audio, mimeType }: RecordedAudio) {
    setTranscribing(true)
    const { data, error: invokeError } = await supabase.functions.invoke('companion-chat', { body: { audio, mimeType } })
    setTranscribing(false)
    if (invokeError || typeof data?.text !== 'string') {
      setError('Não deu para transcrever o áudio agora. Tente de novo em instantes.')
      return
    }
    const heard = data.text.trim()
    if (!heard) {
      setError('Não deu para entender o áudio. Tente falar mais perto do microfone.')
      return
    }
    setDraft((current) => (current.trim() ? `${current.trimEnd()} ${heard}` : heard))
  }

  function recorderFailed(reason: RecorderError) {
    setError(reason === 'denied' ? 'Libere o microfone nas permissões do navegador para mandar áudio.' : 'Não deu para usar o microfone neste aparelho.')
  }

  function toggleRecording() {
    if (recorder.recording) return recorder.stop()
    setError('')
    void recorder.start()
  }

  useEffect(() => {
    if (!userId || !loadHistory) return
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
  }, [userId, loadHistory])

  // Guarda na conversa as falas que não passaram pela IA (o "sim" e o "feito").
  function saveNotes(notes: Omit<ChatMessage, 'id'>[]) {
    const local = notes.map((note) => ({ ...note, id: `note-${crypto.randomUUID()}` }))
    setMessages((current) => [...current, ...local])
    void supabase.functions.invoke('companion-chat', { body: { notes: notes.map(({ role, text }) => ({ role, text })) } })
  }

  function settle(messageId: string, confirmed: boolean, typed?: string) {
    const target = messages.find((item) => item.id === messageId)
    if (!target?.pendingAction) return
    setMessages((current) => current.map((item) => (item.id === messageId ? { ...item, pendingAction: undefined } : item)))
    const result = confirmed ? applyCompanionAction(target.pendingAction) : { text: 'Tudo bem, deixei como estava.' }
    saveNotes([...(typed ? [{ role: 'user' as const, text: typed }] : []), { role: 'companion', text: result.text }])
  }

  async function send(text = draft) {
    const message = text.trim()
    if (!message || pending || !profile) return
    // Resposta curta a um pedido de confirmação: resolve aqui, sem a IA.
    const awaiting = [...messages].reverse().find((item) => item.role === 'companion')
    const answer = awaiting?.pendingAction ? confirmationAnswer(message) : null
    if (awaiting && answer) {
      setDraft('')
      setError('')
      settle(awaiting.id, answer === 'yes', message)
      return
    }
    if (awaiting?.pendingAction) setMessages((current) => current.map((item) => (item.id === awaiting.id ? { ...item, pendingAction: undefined } : item)))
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
        workspaceId,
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
    const action = (data.action ?? null) as CompanionChatAction | null
    const turn: ChatMessage[] = saved.length === 2 ? saved : [temp, { id: `reply-${crypto.randomUUID()}`, role: 'companion', text: data.reply as string }]
    if (action && needsConfirmation(action)) turn[turn.length - 1] = { ...turn[turn.length - 1]!, pendingAction: action }
    setMessages((current) => [...current.filter((item) => item.id !== temp.id), ...turn])
    if (action && !needsConfirmation(action)) {
      const result = applyCompanionAction(action)
      if (!result.ok) saveNotes([{ role: 'companion', text: result.text }])
    }
  }

  return { userId, messages, setMessages, draft, setDraft, pending, error, transcribing, canRecord, recorder, toggleRecording, send, settle, saveNotes, model, name }
}

export type CompanionConversation = ReturnType<typeof useCompanionConversation>

export function CompanionChat() {
  const chat = useCompanionConversation()
  const { userId, messages, setMessages, pending, send, name } = chat
  const list = useRef<HTMLDivElement>(null)

  // Sempre mostra a última fala.
  useEffect(() => {
    const element = list.current
    if (element) element.scrollTop = element.scrollHeight
  }, [messages.length, pending])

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
        <ChatMessages chat={chat} />
      </div>
      <ChatComposer chat={chat} />
    </Card>
  )
}

// Falas em balões: as do companheiro com a cabeça dele ao lado, as do usuário em azul.
export function ChatMessages({ chat, heads = true }: { chat: CompanionConversation; heads?: boolean }) {
  const { messages, pending, settle, model, name } = chat
  return (
    <>
      {messages.map((item) =>
        item.role === 'user' ? (
          <p
            key={item.id}
            data-chat-role="user"
            data-tail="right"
            className="speech-bubble speech-bubble-user mr-2 max-w-[80%] self-end whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm"
          >
            {item.text}
          </p>
        ) : (
          <div key={item.id} className={cn("flex max-w-full items-start gap-3 self-start sm:max-w-[88%]", !heads && "ml-3 mr-2")}>
            {heads && <CompanionSprite model={model} anim="idle" scale={2.4} portrait className="shrink-0" />}
            <div data-chat-role="companion" data-tail="left" className="speech-bubble rounded-2xl px-3.5 py-2 text-sm text-text">
              <p className="whitespace-pre-wrap">{item.text}</p>
              {item.pendingAction && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => settle(item.id, true)}>
                    Confirmar
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => settle(item.id, false)}>
                    Cancelar
                  </Button>
                </div>
              )}
            </div>
          </div>
        ),
      )}
      {pending && (
        <div className="flex items-start gap-3 self-start">
          {heads && <CompanionSprite model={model} anim="idle" scale={2.4} portrait className="shrink-0" />}
          <p data-tail="left" className="speech-bubble rounded-2xl px-3.5 py-2 text-sm text-text-faint">
            {name} está pensando…
          </p>
        </div>
      )}
    </>
  )
}

// Campo de mensagem com o microfone, avisos de gravação e erros.
export function ChatComposer({ chat, autoFocus }: { chat: CompanionConversation; autoFocus?: boolean }) {
  const { draft, setDraft, send, error, transcribing, canRecord, recorder, toggleRecording, name } = chat
  return (
    <>
    {(recorder.recording || transcribing) && (
      <p className="flex items-center gap-2 text-xs text-text-muted" aria-live="polite">
        {recorder.recording ? (
          <>
            <span className="h-2 w-2 rounded-full bg-danger motion-safe:animate-pulse" aria-hidden />
            Gravando {clock(recorder.seconds)} de {clock(MAX_RECORDING_SECONDS)} · toque no quadrado para parar
          </>
        ) : (
          'Transcrevendo o áudio…'
        )}
      </p>
    )}
    {error && (
      <p role="alert" className="text-xs text-danger">
        {error}
      </p>
    )}
    <MessageComposer
      value={draft}
      onChange={setDraft}
      onSubmit={() => void send()}
      placeholder={`Fale com ${name}…`}
      autoFocus={autoFocus}
      disabled={recorder.recording || transcribing}
      actions={
        canRecord && (
          <button
            type="button"
            onClick={toggleRecording}
            disabled={transcribing}
            aria-label={recorder.recording ? 'Parar gravação' : 'Gravar áudio'}
            title={recorder.recording ? 'Parar gravação' : 'Gravar áudio'}
            data-voice-button
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60',
              recorder.recording ? 'bg-danger text-white' : 'bg-surface-alt text-text-muted hover:text-accent',
            )}
          >
            {transcribing ? <LoaderCircle size={16} className="motion-safe:animate-spin" /> : recorder.recording ? <Square size={14} fill="currentColor" /> : <Mic size={16} />}
          </button>
        )
      }
    />
    </>
  )
}
