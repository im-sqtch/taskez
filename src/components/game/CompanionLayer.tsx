import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CompanionBubble } from '@/components/game/CompanionBubble'
import { ChatComposer, ChatMessages, useCompanionConversation } from '@/components/game/CompanionChat'
import { ChestOpenSheet, type ChestTarget } from '@/components/game/ChestsSection'
import { useCompanionAction } from '@/components/game/companionActions'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import { dateKey } from '@/lib/calendar'
import { achievementByCode, liveStreak } from '@/lib/gameAchievements'
import {
  achievementMessage,
  callMessage,
  chestMessage,
  greetingMessage,
  levelUpMessage,
  overdueMessage,
  seedFrom,
  streakRiskMessage,
  suggestionMessage,
  tipMessage,
  waterReminderMessage,
  weeklyMessage,
  xpMessage,
  type CompanionAction,
  type CompanionContext,
  type CompanionMessage,
} from '@/lib/companionLines'
import { levelForXp, levelName, levelProgress } from '@/lib/game'
import { behindSchedule, cupsDrunk, goalCups } from '@/lib/gameWater'
import { playChirp } from '@/lib/gameSound'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { useWorkspaceTasks } from '@/store/dataStore'
import { useGameStore, type XpChange } from '@/store/gameStore'
import { useUiStore } from '@/store/uiStore'

// O companheiro que aparece sozinho de vez em quando: entra andando pelo canto
// da tela, fala uma frase pronta (com atalhos) e vai embora. Quando aparece
// fica guardado só neste aparelho: é ritmo de interface, não dado da conta.

const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const FIRST_DELAY = 2500
const STAY = 15000
const BETWEEN = 25 * MINUTE
const OVERDUE_EVERY = 4 * HOUR
const XP_EVERY = 10 * MINUTE
const MAX_PER_DAY = 6
// Lembrete de água: no máximo um a cada 90 min (fora da conta de aparições do dia).
const WATER_EVERY = 90 * MINUTE

interface Memory {
  greetedOn?: string
  overdueAt?: number
  lastShownAt?: number
  day?: string
  shownToday?: number
  weeklyOn?: string
  streakWarnedOn?: string
  xpAt?: number
  tipIndex?: number
  waterAt?: number
}

function readMemory(key: string): Memory {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Memory
  } catch {
    return {}
  }
}

function weekStart(now: Date) {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

interface CompanionLayerProps {
  // Outra comemoração está na tela (boas-vindas, subida de nível).
  blocked: boolean
}

export function CompanionLayer({ blocked }: CompanionLayerProps) {
  const profile = useGameStore((s) => s.profile)
  const userId = useAuthStore((s) => s.currentUserId)
  const firstName = useAuthStore((s) => s.currentUser()?.name.split(' ')[0] ?? '')
  const tasks = useWorkspaceTasks()
  const location = useLocation()
  const navigate = useNavigate()
  const runAction = useCompanionAction()
  const reduceMotion = useReducedMotion()
  // No computador o companheiro aparece 50% maior; no celular fica como está.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)')
    const update = () => setIsDesktop(mediaQuery.matches)
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  const [message, setMessage] = useState<CompanionMessage | null>(null)
  const [walking, setWalking] = useState(false)
  // Indo embora: anda para a direita, de frente para onde vai (e não de ré).
  const [exiting, setExiting] = useState(false)
  const [snoozing, setSnoozing] = useState(false)
  // Conversa aberta pelo botão "Responder": o companheiro fica e os balões sobem.
  const [chatting, setChatting] = useState(false)
  const chat = useCompanionConversation(false)
  const chatList = useRef<HTMLDivElement>(null)
  // Baú aberto ali mesmo, sem trocar de tela.
  const [chestToOpen, setChestToOpen] = useState<ChestTarget | null>(null)
  const [hovered, setHovered] = useState(false)
  const pending = useRef<CompanionMessage | null>(null)
  // Espelho de `message` para o relógio (que não recomeça a cada fala).
  const showing = useRef(false)
  useEffect(() => {
    showing.current = message !== null
  }, [message])
  const memoryKey = `taskez-companion:${userId ?? ''}`

  const auto = profile?.companionAuto ?? true
  const onCompanionPage = location.pathname.startsWith('/companion')
  const model = profile?.avatar ?? 'broto'
  const loadCompanionVoice = useGameStore((s) => s.loadCompanionVoice)
  const gameOn = Boolean(profile?.enabled)
  // Voz do dia (IA): pede ao entrar e ao trocar de companheiro.
  useEffect(() => {
    if (gameOn) void loadCompanionVoice()
  }, [gameOn, model, loadCompanionVoice])

  const streakState = profile?.streak
  const context = useCallback(
    (): CompanionContext => ({ now: new Date(), firstName, tasks, streak: streakState ? liveStreak(streakState, dateKey(new Date())).count : 0 }),
    [firstName, tasks, streakState],
  )

  const remember = useCallback(
    (patch: Partial<Memory>) => {
      const next = { ...readMemory(memoryKey), ...patch }
      localStorage.setItem(memoryKey, JSON.stringify(next))
      return next
    },
    [memoryKey],
  )

  const show = useCallback(
    (next: CompanionMessage) => {
      if (blocked || onCompanionPage || chatting) {
        pending.current = next
        return
      }
      // Virou o dia com o app aberto: pede a voz nova.
      void loadCompanionVoice()
      const today = dateKey(new Date())
      const memory = readMemory(memoryKey)
      remember({ lastShownAt: Date.now(), day: today, shownToday: (memory.day === today ? memory.shownToday ?? 0 : 0) + 1 })
      setSnoozing(false)
      setExiting(false)
      setWalking(!reduceMotion && !message)
      setMessage(next)
      if (profile?.soundEnabled) playChirp()
    },
    [blocked, onCompanionPage, memoryKey, remember, reduceMotion, message, profile?.soundEnabled, loadCompanionVoice],
  )

  const showRef = useRef(show)
  useEffect(() => {
    showRef.current = show
  }, [show])

  const leave = useCallback(() => {
    setSnoozing(false)
    setChatting(false)
    setExiting(true)
    setWalking(!reduceMotion)
    // Deixa o quadro de "andando" ser desenhado antes de sair de cena.
    window.setTimeout(() => setMessage(null), 30)
  }, [reduceMotion])

  // Falas guardadas enquanto havia outra comemoração na tela.
  useEffect(() => {
    if (blocked || onCompanionPage || chatting || !pending.current) return
    const next = pending.current
    pending.current = null
    const id = window.setTimeout(() => show(next), 600)
    return () => window.clearTimeout(id)
  }, [blocked, onCompanionPage, chatting, show])

  // Escolhe o que dizer quando é hora de aparecer sozinho.
  const pickMessage = useCallback(async (): Promise<CompanionMessage | null> => {
    const now = new Date()
    const memory = readMemory(memoryKey)
    const today = dateKey(now)
    // Água atrasada no ritmo do dia (dentro da janela escolhida).
    const { profile: gameProfile, waterToday } = useGameStore.getState()
    const water = gameProfile?.water?.settings
    if (water?.reminders && waterToday && memory.greetedOn === today && Date.now() - (memory.waterAt ?? 0) > WATER_EVERY && behindSchedule(now, waterToday.ml, water)) {
      remember({ waterAt: Date.now() })
      return waterReminderMessage(cupsDrunk(waterToday.ml, water.cupMl), goalCups(water), seedFrom(today) + now.getHours())
    }
    if ((memory.day === today ? memory.shownToday ?? 0 : 0) >= MAX_PER_DAY && memory.greetedOn === today) return null
    if (memory.greetedOn !== today) {
      remember({ greetedOn: today })
      return greetingMessage(context())
    }
    const overdue = overdueMessage(context())
    if (overdue && Date.now() - (memory.overdueAt ?? 0) > OVERDUE_EVERY) {
      remember({ overdueAt: Date.now() })
      return overdue
    }
    // Fim do dia com a sequência ainda sem contar hoje.
    if (streakState && now.getHours() >= 18 && memory.streakWarnedOn !== today) {
      const live = liveStreak(streakState, today)
      if (live.atRisk && live.count >= 2) {
        remember({ streakWarnedOn: today })
        return streakRiskMessage(live.count, live.freezesNeeded)
      }
    }
    // Resumo da semana: sexta à tarde ou no fim de semana, uma vez por semana.
    const week = dateKey(weekStart(now))
    const day = now.getDay()
    if (memory.weeklyOn !== week && ((day === 5 && now.getHours() >= 15) || day === 6 || day === 0)) {
      remember({ weeklyOn: week })
      const start = weekStart(now)
      const done = tasks.filter((task) => task.completedAt && new Date(task.completedAt) >= start).length
      const { data } = await supabase.from('game_xp_events').select('amount').gte('created_at', start.toISOString())
      const xp = ((data ?? []) as { amount: number }[]).reduce((sum, row) => sum + row.amount, 0)
      return weeklyMessage(done, xp)
    }
    const tipIndex = (memory.tipIndex ?? 0) + 1
    remember({ tipIndex })
    return tipIndex % 2 === 1 ? suggestionMessage(context()) : tipMessage(seedFrom(today) + tipIndex)
  }, [memoryKey, remember, context, tasks, streakState])

  // Primeira aparição (bom dia) e depois de tempos em tempos.
  useEffect(() => {
    if (!auto || !userId) return
    let cancelled = false
    async function maybeAppear() {
      if (cancelled || document.visibilityState !== 'visible' || showing.current) return
      const memory = readMemory(memoryKey)
      const greeted = memory.greetedOn === dateKey(new Date())
      if (greeted && Date.now() - (memory.lastShownAt ?? 0) < BETWEEN) return
      const next = await pickMessage()
      if (!cancelled && next) showRef.current(next)
    }
    const first = window.setTimeout(() => void maybeAppear(), FIRST_DELAY)
    const every = window.setInterval(() => void maybeAppear(), MINUTE)
    return () => {
      cancelled = true
      window.clearTimeout(first)
      window.clearInterval(every)
    }
  }, [auto, userId, memoryKey, pickMessage])

  // Reage ao XP: comemora a subida de nível e, às vezes, um ganho.
  const reactToXpRef = useRef<(change: XpChange) => void>(() => {})
  const showLater = useRef<(message: CompanionMessage) => void>(() => {})
  useEffect(
    () =>
      useGameStore.subscribe((state, previous) => {
        if (state.lastChange && state.lastChange !== previous.lastChange) reactToXpRef.current(state.lastChange)
        // Baú novo: o companheiro avisa que guardou (se ele aparece sozinho).
        if (state.lastChest && state.lastChest !== previous.lastChest && state.profile?.companionAuto) {
          const message = chestMessage(state.lastChest.rarity)
          window.setTimeout(() => showLater.current(message), 1800)
        }
        // Conquista nova: comemora logo depois do "+XP".
        if (state.lastAchievement && state.lastAchievement !== previous.lastAchievement) {
          const achievement = achievementByCode(state.lastAchievement.code)
          if (achievement) {
            const message = achievementMessage(achievement.name, achievement.description)
            window.setTimeout(() => showLater.current(message), 1200)
          }
        }
      }),
    [],
  )
  useEffect(() => {
    showLater.current = show
  }, [show])
  useEffect(() => {
    reactToXpRef.current = (lastChange) => {
      const gained = lastChange.to - lastChange.from
      const level = levelForXp(lastChange.to)
      if (level > levelForXp(lastChange.from)) {
        show(levelUpMessage(level, levelName(level)))
        return
      }
      if (gained <= 0 || !auto) return
      const memory = readMemory(memoryKey)
      if (Date.now() - (memory.xpAt ?? 0) < XP_EVERY) return
      remember({ xpAt: Date.now() })
      const progress = levelProgress(lastChange.to)
      // No nível máximo não há "faltam X para o próximo".
      if (progress.max) return
      show(xpMessage(gained, progress.toNext, progress.level + 1, lastChange.id))
    }
  }, [auto, memoryKey, remember, show])

  // Some sozinho depois de um tempo, a menos que o mouse esteja em cima.
  useEffect(() => {
    if (!message || hovered || walking || chatting) return
    const id = window.setTimeout(leave, message.actions.length > 0 ? STAY + 5000 : STAY)
    return () => window.clearTimeout(id)
  }, [message, hovered, walking, chatting, leave])

  // Novas falas da conversa: rola para a última, perto do companheiro.
  useEffect(() => {
    const element = chatList.current
    if (element) element.scrollTop = element.scrollHeight
  }, [chat.messages.length, chat.pending, chatting])

  function openChat(opening: string) {
    chat.setMessages([])
    setChatting(true)
    // A fala que abriu a conversa entra no histórico, para a IA saber do que se fala.
    void supabase.functions.invoke('companion-chat', { body: { notes: [{ role: 'companion', text: opening }] } })
  }

  function startChat() {
    if (message) openChat(message.text)
  }

  // Toque na cabeça do companheiro no card: ele entra (ou, se já está na tela,
  // abre a conversa ali mesmo). Na tela dele, só leva ao campo da conversa.
  const companionCall = useUiStore((s) => s.companionCall)
  const handledCall = useRef(companionCall)
  useEffect(() => {
    if (companionCall === handledCall.current) return
    handledCall.current = companionCall
    if (onCompanionPage) {
      document.querySelector<HTMLTextAreaElement>('[data-companion-chat] textarea')?.focus()
      return
    }
    const canChat = !!profile?.aiChat
    if (message) {
      if (canChat && !chatting) openChat(message.text)
      return
    }
    const next = callMessage(firstName, canChat)
    show(next)
    if (canChat && !blocked) openChat(next.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companionCall])

  function handleAction(action: CompanionAction) {
    if (action.kind === 'chests') {
      // Abre o baú mais novo ali mesmo.
      const newest = [...useGameStore.getState().chests].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      if (newest) {
        setChestToOpen({ id: newest.id, rarity: newest.rarity, count: 1 })
        leave()
        return
      }
    }
    runAction(action)
    leave()
  }

  function snooze() {
    setSnoozing(true)
    window.setTimeout(leave, 1400)
  }

  const anim = walking ? 'walk' : snoozing ? 'sleep' : message?.mood ?? 'idle'

  return (
    <>
    <AnimatePresence>
      {message && !onCompanionPage && (
        <motion.div
          key="companion"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+92px)] right-3 z-[45] flex flex-col items-end lg:bottom-6 lg:right-6"
          initial={reduceMotion ? { opacity: 0 } : { x: isDesktop ? 260 : 160 }}
          animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { x: isDesktop ? 280 : 180 }}
          transition={{ duration: reduceMotion ? 0.2 : 1.1, ease: 'linear' }}
          onAnimationComplete={() => setWalking(false)}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          data-companion
        >
          {!walking && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={chatting ? 'mb-3 flex w-[calc(100vw-24px)] flex-col gap-2 sm:w-[380px]' : 'mb-3 w-[calc(100vw-24px)] sm:w-[340px]'}
            >
              <div ref={chatList} className={chatting ? 'flex max-h-[min(55dvh,480px)] flex-col gap-2 overflow-y-auto overscroll-contain px-2 pb-3 pt-1' : undefined} aria-live="polite">
                <CompanionBubble
                  message={message}
                  onAction={handleAction}
                  onClose={leave}
                  onSnooze={!chatting && message.actions.length > 0 ? snooze : undefined}
                  onReply={profile?.aiChat && !chatting ? startChat : undefined}
                  tail={chatting ? 'none' : 'down'}
                  className={chatting ? 'shrink-0 shadow-none' : undefined}
                />
                {chatting && <ChatMessages chat={chat} heads={false} />}
              </div>
              {chatting && (
                <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-2 shadow-lg" data-companion-floating-chat>
                  <ChatComposer chat={chat} autoFocus />
                </div>
              )}
            </motion.div>
          )}
          <button
            type="button"
            onClick={() => {
              leave()
              navigate('/companion')
            }}
            aria-label="Abrir companheiro"
            title="Abrir companheiro"
            className="rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-accent"
          >
            <CompanionSprite model={model} anim={anim} accessory={profile?.accessory} equipment={profile?.equipment} scale={isDesktop ? 4.5 : 3} facing={exiting ? 'right' : 'left'} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
    <ChestOpenSheet target={chestToOpen} onClose={() => setChestToOpen(null)} />
    </>
  )
}
