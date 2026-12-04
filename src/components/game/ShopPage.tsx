import { ArrowLeft, Check, Lock, Pause, Play, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CoinAmount } from '@/components/game/CoinAmount'
import { ItemIcon } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { CompanionAccessory, CompanionModel } from '@/lib/companionSprites'
import {
  CATEGORY_LABELS,
  MAX_FREEZES,
  RARITY_COLORS,
  RARITY_LABELS,
  SHOP_ITEMS,
  type EquipSlot,
  type GameItem,
  type GamePalette,
  type ItemCategory,
  type SoundPack,
} from '@/lib/gameShop'
import { focusTrackById } from '@/lib/focusMusic'
import { previewSoundPack } from '@/lib/gameSound'
import { cn } from '@/lib/utils'
import { confirmAction } from '@/store/confirmStore'
import { useGameStore } from '@/store/gameStore'
import { usePomodoroStore } from '@/store/pomodoroStore'

// Loja do modo game. A moeda é a task coin (TC), que vem dos baús; o XP não
// é mais gasto. Lendários não são vendidos: só saem de baú.

const CATEGORY_ORDER: ItemCategory[] = ['weapon', 'shield', 'helmet', 'armor', 'relic', 'utility', 'consumable', 'companion', 'accessory', 'palette', 'sound', 'music']
const EQUIP: ItemCategory[] = ['weapon', 'shield', 'helmet', 'armor']
// Prévia das músicas: os primeiros 30 segundos.
const PREVIEW_SECONDS = 30

const ERRORS: Record<string, string> = {
  insufficient: 'Task coins insuficientes para esta compra.',
  owned: 'Você já tem este item.',
  max_freezes: `Você já tem ${MAX_FREEZES} pergaminhos de proteção, o máximo.`,
  unknown: 'Este item não está disponível.',
  network: 'Não foi possível falar com o servidor. Tente de novo.',
}

export function ShopPage() {
  const navigate = useNavigate()
  const profile = useGameStore((s) => s.profile)
  const inventory = useGameStore((s) => s.inventory)
  const offers = useGameStore((s) => s.offers)
  const loadOffers = useGameStore((s) => s.loadOffers)
  const buy = useGameStore((s) => s.buy)
  const equip = useGameStore((s) => s.equip)
  const setAvatar = useGameStore((s) => s.setAvatar)
  const setAccessory = useGameStore((s) => s.setAccessory)
  const setPalette = useGameStore((s) => s.setPalette)
  const setSoundPack = useGameStore((s) => s.setSoundPack)
  const focusTrack = usePomodoroStore((s) => (s.musicSource === 'lofi' ? s.trackId : null))
  const setTrack = usePomodoroStore((s) => s.setTrack)
  const setMusicSource = usePomodoroStore((s) => s.setMusicSource)
  const { hash } = useLocation()
  const previewAudio = useRef<HTMLAudioElement | null>(null)
  const [previewing, setPreviewing] = useState<string | null>(null)

  useEffect(() => {
    void loadOffers()
  }, [loadOffers])

  // Vindo do modo foco ("Mais músicas na loja"), já abre nas músicas.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  useEffect(() => () => previewAudio.current?.pause(), [])

  // Ouvir um trecho da música antes de comprar (toque de novo para parar).
  function togglePreview(entry: GameItem) {
    const audio = (previewAudio.current ??= new Audio())
    if (previewing === entry.code) {
      audio.pause()
      setPreviewing(null)
      return
    }
    const stop = () => {
      audio.pause()
      setPreviewing(null)
    }
    audio.src = focusTrackById(entry.value_key!)?.src ?? ''
    audio.volume = 0.5
    audio.onended = stop
    audio.onerror = stop
    audio.ontimeupdate = () => {
      if (audio.currentTime >= PREVIEW_SECONDS) stop()
    }
    setPreviewing(entry.code)
    void audio.play().catch(() => setPreviewing(null))
  }

  if (!profile) return null
  const offerPrice = new Map(offers.map((offer) => [offer.item, offer.price]))
  const owns = (entry: GameItem) => entry.category !== 'consumable' && (inventory[entry.code] ?? 0) > 0

  function inUse(entry: GameItem) {
    if (!profile) return false
    if (EQUIP.includes(entry.category)) return profile.equipment[entry.category as EquipSlot] === entry.code
    if (entry.category === 'companion') return profile.avatar === entry.value_key
    if (entry.category === 'accessory') return profile.accessory === entry.value_key
    if (entry.category === 'palette') return profile.palette === entry.value_key
    if (entry.category === 'sound') return profile.soundPack === entry.value_key
    if (entry.category === 'music') return focusTrack === entry.value_key
    return false
  }

  // Usar ou tirar (equipamento vai no companheiro; cosméticos ligam no perfil).
  function toggle(entry: GameItem, forceOn = false) {
    const on = forceOn || !inUse(entry)
    if (EQUIP.includes(entry.category)) void equip(entry.category as EquipSlot, on ? entry.code : null)
    else if (entry.category === 'companion') setAvatar(entry.value_key as CompanionModel)
    else if (entry.category === 'accessory') setAccessory(on ? (entry.value_key as CompanionAccessory) : null)
    else if (entry.category === 'palette') setPalette(on ? (entry.value_key as GamePalette) : 'forest')
    else if (entry.category === 'sound') setSoundPack(on ? (entry.value_key as SoundPack) : 'classic')
    else if (entry.category === 'music' && on) {
      setMusicSource('lofi')
      setTrack(entry.value_key!)
    }
  }

  function askToBuy(entry: GameItem, price: number) {
    if (!profile) return
    const usable = entry.category !== 'consumable' && entry.category !== 'relic' && entry.category !== 'utility'
    confirmAction({
      title: `Comprar ${entry.name}?`,
      description: `Custa ${price} TC. Você fica com ${profile.coins - price} TC.${entry.category === 'music' ? ' Ela entra na lista de músicas do modo foco.' : usable ? ' Ele já entra em uso.' : ''}`,
      confirmLabel: 'Comprar',
      onConfirm: async () => {
        const result = await buy(entry.code)
        if (!result.ok) {
          confirmAction({ title: 'Não foi possível comprar', description: ERRORS[result.error] ?? ERRORS.unknown!, hideCancel: true, onConfirm: () => {} })
          return
        }
        if (usable) toggle(entry, true)
      },
    })
  }

  function renderItem(entry: GameItem, offer?: number) {
    if (!profile) return null
    const has = owns(entry)
    const using = has && inUse(entry)
    const price = offer ?? offerPrice.get(entry.code) ?? entry.price!
    const affordable = profile.coins >= price
    const fullOfFreezes = entry.code === 'freeze' && profile.streak.freezes >= MAX_FREEZES
    const usable = entry.category !== 'consumable' && entry.category !== 'relic' && entry.category !== 'utility'
    return (
      <Card key={`${offer ? 'offer-' : ''}${entry.code}`} className="flex items-center gap-3" data-shop-item={entry.code} data-offer={offer ? 'true' : undefined}>
        <span className="flex h-16 w-14 shrink-0 items-center justify-center">
          {entry.category === 'music' ? (
            <button
              type="button"
              onClick={() => togglePreview(entry)}
              aria-label={previewing === entry.code ? `Parar ${entry.name}` : `Ouvir um trecho de ${entry.name}`}
              aria-pressed={previewing === entry.code}
              title={previewing === entry.code ? 'Parar' : 'Ouvir um trecho'}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                previewing === entry.code ? 'bg-accent text-white' : 'bg-surface-alt text-text-muted hover:text-accent',
              )}
            >
              {previewing === entry.code ? <Pause size={16} /> : <Play size={16} />}
            </button>
          ) : entry.category === 'sound' ? (
            <button
              type="button"
              onClick={() => previewSoundPack(entry.value_key as SoundPack)}
              aria-label={`Ouvir ${entry.name}`}
              title="Ouvir"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-alt text-text-muted transition-colors hover:text-accent"
            >
              <Play size={16} />
            </button>
          ) : (
            <ItemIcon code={entry.code} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text">{entry.name}</p>
          <p className="text-xs text-text-muted">{entry.description}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold">
            <span style={{ color: RARITY_COLORS[entry.rarity] }}>{RARITY_LABELS[entry.rarity]}</span>
            {entry.power > 0 && <span className="text-text-faint">Poder {entry.power}</span>}
            {has ? (
              <span className="text-accent">Comprado</span>
            ) : (
              <span className="flex items-center gap-1 text-text-muted">
                <CoinAmount value={price} />
                {price !== entry.price && <s className="font-medium text-text-faint">{entry.price}</s>}
              </span>
            )}
            {entry.code === 'freeze' && <span className="text-text-faint">você tem {profile.streak.freezes}</span>}
          </p>
        </div>
        {has ? (
          !usable ? null : (entry.category === 'companion' || entry.category === 'music') && using ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-accent">
              <Check size={14} /> {entry.category === 'music' ? 'No foco' : 'Em uso'}
            </span>
          ) : (
            <Button size="sm" variant={using ? 'ghost' : 'secondary'} onClick={() => toggle(entry)}>
              {using ? 'Tirar' : EQUIP.includes(entry.category) ? 'Equipar' : entry.category === 'music' ? 'Tocar no foco' : 'Usar'}
            </Button>
          )
        ) : (
          <Button
            size="sm"
            onClick={() => askToBuy(entry, price)}
            disabled={!affordable || fullOfFreezes}
            title={!affordable ? `Faltam ${price - profile.coins} TC` : fullOfFreezes ? 'Máximo de pergaminhos' : undefined}
            icon={!affordable ? <Lock size={13} /> : undefined}
          >
            {!affordable ? `Faltam ${price - profile.coins}` : 'Comprar'}
          </Button>
        )}
      </Card>
    )
  }

  const offerItems = offers.map((offer) => ({ entry: SHOP_ITEMS.find((item) => item.code === offer.item), price: offer.price })).filter((offer) => offer.entry)

  return (
    <div className="flex flex-col gap-6 pb-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <header className="sticky top-0 z-20 -mb-4 flex items-center gap-3 bg-base px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-4">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
          <ArrowLeft size={19} />
        </button>
        <h1 className="flex-1 text-2xl font-bold text-text">Loja</h1>
        <Button variant="secondary" size="sm" onClick={() => navigate('/collection')}>
          Coleção
        </Button>
      </header>

      <div className="px-5">
        <Card className="flex items-center gap-3">
          <span className="text-lg text-text" data-shop-balance>
            <CoinAmount value={profile.coins} size="md" />
          </span>
          <p className="min-w-0 flex-1 text-xs text-text-muted">Task coins vêm dos baús das tarefas concluídas no prazo. Lendários só saem de baú.</p>
        </Card>
      </div>

      {offerItems.length > 0 && (
        <section className="flex flex-col gap-3 px-5">
          <h2 className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-text-faint">
            <Sparkles size={13} /> Ofertas do dia · 30% off
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{offerItems.map((offer) => renderItem(offer.entry!, offer.price))}</div>
        </section>
      )}

      {CATEGORY_ORDER.map((category) => {
        const items = SHOP_ITEMS.filter((entry) => entry.category === category)
        if (items.length === 0) return null
        return (
          <section key={category} id={category === 'music' ? 'musicas' : undefined} className="flex scroll-mt-20 flex-col gap-3 px-5">
            <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">{CATEGORY_LABELS[category]}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{items.map((entry) => renderItem(entry))}</div>
          </section>
        )
      })}
    </div>
  )
}

