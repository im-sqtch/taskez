import { ArrowLeft, Check, Lock, Play } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import { PixelIcon } from '@/components/game/PixelIcon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { CompanionAccessory, CompanionModel } from '@/lib/companionSprites'
import { levelProgress } from '@/lib/game'
import {
  MAX_FREEZES,
  purchaseOutcome,
  SHOP_CATEGORY_LABELS,
  SHOP_ITEMS,
  type GamePalette,
  type ShopCategory,
  type ShopItem,
  type SoundPack,
} from '@/lib/gameShop'
import { previewSoundPack } from '@/lib/gameSound'
import { cn } from '@/lib/utils'
import { confirmAction } from '@/store/confirmStore'
import { useGameStore } from '@/store/gameStore'
import { LevelBadge } from './GameModule'

// Loja do modo game: o XP é a moeda. Comprar desconta do XP total, e o nível
// pode descer (a confirmação avisa antes).

const CATEGORIES = Object.keys(SHOP_CATEGORY_LABELS) as ShopCategory[]

// Amostra de cores de cada paleta do tema game.
const PALETTE_SWATCH: Record<string, string[]> = {
  dungeon: ['#15171f', '#232736', '#c8553d', '#f3ead4'],
  ocean: ['#dde8eb', '#fbfdfd', '#1e6fa8', '#001929'],
}

const ERRORS: Record<string, string> = {
  insufficient: 'XP insuficiente para esta compra.',
  owned: 'Você já tem este item.',
  max_freezes: `Você já tem ${MAX_FREEZES} congelamentos, o máximo.`,
  unknown: 'Este item não está disponível.',
  network: 'Não foi possível falar com o servidor. Tente de novo.',
}

export function ShopPage() {
  const navigate = useNavigate()
  const profile = useGameStore((s) => s.profile)
  const purchases = useGameStore((s) => s.purchases)
  const buy = useGameStore((s) => s.buy)
  const setAvatar = useGameStore((s) => s.setAvatar)
  const setAccessory = useGameStore((s) => s.setAccessory)
  const setPalette = useGameStore((s) => s.setPalette)
  const setSoundPack = useGameStore((s) => s.setSoundPack)

  if (!profile) return null
  const progress = levelProgress(profile.xp)
  const owned = new Set(purchases)

  function inUse(item: ShopItem) {
    if (!profile) return false
    if (item.category === 'companion') return profile.avatar === item.value
    if (item.category === 'accessory') return profile.accessory === item.value
    if (item.category === 'palette') return profile.palette === item.value
    if (item.category === 'sound') return profile.soundPack === item.value
    return false
  }

  function equip(item: ShopItem) {
    if (item.category === 'companion') setAvatar(item.value as CompanionModel)
    if (item.category === 'accessory') setAccessory(inUse(item) ? null : (item.value as CompanionAccessory))
    if (item.category === 'palette') setPalette(inUse(item) ? 'forest' : (item.value as GamePalette))
    if (item.category === 'sound') setSoundPack(inUse(item) ? 'classic' : (item.value as SoundPack))
  }

  function askToBuy(item: ShopItem) {
    if (!profile) return
    const outcome = purchaseOutcome(profile.xp, item.price)
    const levelNote = outcome.dropsLevel ? ` Você volta para o nível ${outcome.levelAfter} (${outcome.levelName}).` : ''
    confirmAction({
      title: `Comprar ${item.name}?`,
      description: `Custa ${item.price} XP. Você fica com ${outcome.after} XP.${levelNote}`,
      confirmLabel: 'Comprar',
      onConfirm: async () => {
        const result = await buy(item.code)
        if (!result.ok) {
          confirmAction({ title: 'Não foi possível comprar', description: ERRORS[result.error] ?? ERRORS.unknown!, hideCancel: true, onConfirm: () => {} })
          return
        }
        // Itens de usar já entram em uso ao comprar.
        if (item.category !== 'consumable') equip(item)
      },
    })
  }

  function preview(item: ShopItem) {
    if (item.category === 'companion') return <CompanionSprite model={item.value as CompanionModel} anim="idle" scale={2} />
    if (item.category === 'accessory') return <CompanionSprite model={profile!.avatar} anim="idle" accessory={item.value as CompanionAccessory} scale={2} />
    if (item.category === 'palette')
      return (
        <span className="grid grid-cols-2 overflow-hidden rounded-md border-2 border-game-ink">
          {PALETTE_SWATCH[item.value]!.map((color) => (
            <span key={color} className="h-5 w-5" style={{ backgroundColor: color }} />
          ))}
        </span>
      )
    if (item.category === 'sound')
      return (
        <button
          type="button"
          onClick={() => previewSoundPack(item.value as SoundPack)}
          aria-label={`Ouvir ${item.name}`}
          title="Ouvir"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted transition-colors hover:text-accent"
        >
          <Play size={16} />
        </button>
      )
    return (
      <span className="text-text-muted">
        <PixelIcon name="snow" size={33} filled />
      </span>
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <header className="sticky top-0 z-20 -mb-4 flex items-center gap-3 bg-base px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-4">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
          <ArrowLeft size={19} />
        </button>
        <h1 className="text-2xl font-bold text-text">Loja</h1>
      </header>

      <div className="px-5">
        <Card className="flex items-center gap-3">
          <LevelBadge level={progress.level} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-text" data-shop-balance>
              {profile.xp} XP
            </p>
            <p className="text-xs text-text-muted">
              Nível {progress.level} · {progress.name}. Comprar gasta XP e pode fazer você descer de nível.
            </p>
          </div>
        </Card>
      </div>

      {CATEGORIES.map((category) => (
        <section key={category} className="flex flex-col gap-3 px-5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">{SHOP_CATEGORY_LABELS[category]}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SHOP_ITEMS.filter((item) => item.category === category).map((item) => {
              const has = item.category !== 'consumable' && owned.has(item.code)
              const using = has && inUse(item)
              const outcome = purchaseOutcome(profile.xp, item.price)
              const fullOfFreezes = item.code === 'freeze' && profile.streak.freezes >= MAX_FREEZES
              return (
                <Card key={item.code} className="flex items-center gap-3" data-shop-item={item.code}>
                  <span className="flex h-16 w-14 shrink-0 items-center justify-center">{preview(item)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text">{item.name}</p>
                    <p className="text-xs text-text-muted">{item.description}</p>
                    <p className={cn('mt-1 text-[11px] font-semibold', has ? 'text-accent' : 'text-text-faint')}>
                      {has
                        ? 'Comprado'
                        : item.code === 'freeze'
                          ? `${item.price} XP · você tem ${profile.streak.freezes}`
                          : `${item.price} XP`}
                    </p>
                  </div>
                  {has ? (
                    item.category === 'companion' && using ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-accent">
                        <Check size={14} /> Em uso
                      </span>
                    ) : (
                      <Button size="sm" variant={using ? 'ghost' : 'secondary'} onClick={() => equip(item)}>
                        {using ? 'Tirar' : 'Usar'}
                      </Button>
                    )
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => askToBuy(item)}
                      disabled={!outcome.affordable || fullOfFreezes}
                      title={!outcome.affordable ? `Faltam ${outcome.missing} XP` : fullOfFreezes ? 'Máximo de congelamentos' : undefined}
                      icon={!outcome.affordable ? <Lock size={13} /> : undefined}
                    >
                      {!outcome.affordable ? `Faltam ${outcome.missing}` : 'Comprar'}
                    </Button>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
