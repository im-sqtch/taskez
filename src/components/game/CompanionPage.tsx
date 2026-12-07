import { ArrowLeft, Check, Lock, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CompanionBubble } from '@/components/game/CompanionBubble'
import { CompanionChat } from '@/components/game/CompanionChat'
import { useCompanionAction } from '@/components/game/companionActions'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import { PixelIcon } from '@/components/game/PixelIcon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ACHIEVEMENTS } from '@/lib/gameAchievements'
import { SHOP_ITEMS } from '@/lib/gameShop'
import { Switch } from '@/components/ui/Switch'
import { greetingMessage, overdueMessage, suggestionMessage } from '@/lib/companionLines'
import { COMPANION_MODELS, COMPANIONS, type CompanionAnim } from '@/lib/companionSprites'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { useWorkspaceTasks } from '@/store/dataStore'
import { useGameStore } from '@/store/gameStore'
import { GameHud } from './GameModule'
import { ChestsSection } from './ChestsSection'
import { EquipmentSection } from './EquipmentSection'
import { WaterSection } from './WaterTracker'

// Tela própria do companheiro: ele em tamanho grande, o que tem a dizer
// agora, a escolha do modelo e o resumo do progresso no jogo.

const ANIMS: { anim: CompanionAnim; label: string }[] = [
  { anim: 'idle', label: 'Parado' },
  { anim: 'walk', label: 'Andando' },
  { anim: 'celebrate', label: 'Comemorando' },
  { anim: 'sleep', label: 'Dormindo' },
]

interface Stats {
  tasks: number
  subtasks: number
  focus: number
}

export function CompanionPage() {
  const navigate = useNavigate()
  const profile = useGameStore((s) => s.profile)
  const setAvatar = useGameStore((s) => s.setAvatar)
  const setCompanionAuto = useGameStore((s) => s.setCompanionAuto)
  const unlockedCount = useGameStore((s) => s.achievements.length)
  const inventory = useGameStore((s) => s.inventory)
  const userId = useAuthStore((s) => s.currentUserId)
  const firstName = useAuthStore((s) => s.currentUser()?.name.split(' ')[0] ?? '')
  const tasks = useWorkspaceTasks()
  const runAction = useCompanionAction()
  const [anim, setAnim] = useState<CompanionAnim>('idle')
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void supabase
      .from('game_xp_events')
      .select('source')
      .eq('user_id', userId)
      .then(({ data }) => {
        if (cancelled) return
        const rows = (data ?? []) as { source: string }[]
        const count = (source: string) => rows.filter((row) => row.source === source).length
        setStats({ tasks: count('task'), subtasks: count('subtask'), focus: count('focus') })
      })
    return () => {
      cancelled = true
    }
  }, [userId, profile?.xp])

  if (!profile) return null
  const model = profile.avatar
  const isLocked = (option: string) => {
    const code = `companion:${option}`
    return SHOP_ITEMS.some((item) => item.code === code) && !(inventory[code] ?? 0)
  }
  const context = { now: new Date(), firstName, tasks }
  const message = overdueMessage(context) ?? (suggestionMessage(context).topic === 'suggestion' ? suggestionMessage(context) : greetingMessage(context))

  function cycleAnim() {
    setAnim((current) => ANIMS[(ANIMS.findIndex((item) => item.anim === current) + 1) % ANIMS.length]!.anim)
  }

  return (
    <div className="flex flex-col gap-6 pb-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <header className="sticky top-0 z-20 -mb-4 flex items-center gap-3 bg-base px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-4">
        <button
          onClick={() => navigate(-1)}
          aria-label="Voltar"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted"
        >
          <ArrowLeft size={19} />
        </button>
        <h1 className="text-2xl font-bold text-text">Companheiro</h1>
      </header>

      <div className="flex flex-col gap-3 px-5">
        <Card className="flex flex-col items-center gap-4 pb-5 pt-6">
          <button
            type="button"
            onClick={cycleAnim}
            aria-label={`${COMPANIONS[model].name}: trocar animação`}
            title="Toque para trocar a animação"
            className="rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-accent"
          >
            <CompanionSprite model={model} anim={anim} accessory={profile.accessory} equipment={profile.equipment} scale={6} portrait />
          </button>
          <div className="text-center">
            <h2 className="text-lg font-bold text-text">{COMPANIONS[model].name}</h2>
            <p className="text-sm text-text-muted">{COMPANIONS[model].description}</p>
          </div>
          <div className="flex max-w-full flex-wrap justify-center gap-1 rounded-2xl bg-surface-alt p-1" role="group" aria-label="Animação">
            {ANIMS.map((item) => (
              <button
                key={item.anim}
                type="button"
                onClick={() => setAnim(item.anim)}
                aria-pressed={anim === item.anim}
                className={cn('rounded-full px-3 py-1 text-xs font-semibold', anim === item.anim ? 'bg-accent text-white' : 'text-text-muted')}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Card>
        <CompanionBubble message={message} onAction={runAction} tail="up" className="mt-2 shadow-none" />
        {profile.aiChat && <CompanionChat />}
      </div>

      <WaterSection />

      <ChestsSection />

      <EquipmentSection />

      <div className="flex flex-col gap-3 px-5">
        <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Escolha seu companheiro</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* Os que você já pode usar vêm primeiro; os da loja, depois. */}
          {[...COMPANION_MODELS]
            .sort((a, b) => Number(isLocked(a)) - Number(isLocked(b)))
            .map((option) => {
            const selected = option === model
            // Modelos da loja ficam trancados até a compra.
            const shopItem = SHOP_ITEMS.find((item) => item.code === `companion:${option}`)
            const locked = Boolean(shopItem) && !(inventory[shopItem!.code] ?? 0)
            return (
              <button
                key={option}
                type="button"
                onClick={() => (locked ? navigate('/shop') : setAvatar(option))}
                aria-pressed={selected}
                aria-label={locked ? `${COMPANIONS[option].name}: comprar na loja por ${shopItem!.price} TC` : COMPANIONS[option].name}
                className={cn(
                  'ui-card relative flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-colors',
                  selected ? 'border-accent bg-accent-soft' : 'border-border-soft bg-surface hover:bg-surface-alt',
                )}
              >
                {selected && <Check size={15} className="absolute right-2.5 top-2.5 text-accent" aria-hidden />}
                {locked && <Lock size={14} className="absolute right-2.5 top-2.5 text-text-faint" aria-hidden />}
                <span className={cn(locked && 'opacity-50 grayscale')}>
                  <CompanionSprite model={option} anim={selected ? 'celebrate' : 'idle'} accessory={selected ? profile.accessory : null} equipment={selected ? profile.equipment : undefined} scale={3} portrait />
                </span>
                <span className={cn('text-sm font-semibold', selected ? 'text-accent' : 'text-text')}>{COMPANIONS[option].name}</span>
                {locked && <span className="text-[11px] font-medium text-text-faint">{shopItem!.price} TC na loja</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5">
        <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Seu progresso</p>
        <GameHud variant="card" />
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'tarefas no prazo', value: stats?.tasks },
            { label: 'subtarefas', value: stats?.subtasks },
            { label: 'sessões de foco', value: stats?.focus },
          ].map((item) => (
            <Card key={item.label} className="flex flex-col items-center gap-1 py-4">
              <p className="text-lg font-bold text-text">{item.value ?? '–'}</p>
              <p className="text-center text-[11px] text-text-faint">{item.label}</p>
            </Card>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<PixelIcon name="medal" size={15} />} onClick={() => navigate('/achievements')}>
            Conquistas · {unlockedCount} de {ACHIEVEMENTS.length}
          </Button>
          <Button variant="secondary" size="sm" icon={<Store size={15} />} onClick={() => navigate('/shop')}>
            Loja
          </Button>
          <Button variant="secondary" size="sm" icon={<PixelIcon name="medal" size={15} />} onClick={() => navigate('/collection')}>
            Coleção
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 px-5">
        <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Aparições</p>
        <div className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3.5">
          <div className="flex-1">
            <p className="text-sm font-medium text-text">Aparecer sozinho</p>
            <p className="text-xs text-text-faint">Bom dia, avisos de atrasadas, sugestões e o resumo da semana.</p>
          </div>
          <Switch checked={profile.companionAuto} onChange={() => setCompanionAuto(!profile.companionAuto)} aria-label="Aparecer sozinho" />
        </div>
      </div>
    </div>
  )
}
