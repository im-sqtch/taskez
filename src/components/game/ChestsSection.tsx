import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { CoinAmount } from '@/components/game/CoinAmount'
import { ItemIcon, PixelArtView } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { chestArt } from '@/lib/gameItemArt'
import { CHEST_LABELS, itemByCode, RARITY_COLORS, RARITY_LABELS, type EquipSlot, type ItemRarity } from '@/lib/gameShop'
import { playChest } from '@/lib/gameSound'
import { cn } from '@/lib/utils'
import { useGameStore, type ChestContents, type GameChest } from '@/store/gameStore'

// Baús guardados na tela do companheiro: tocar abre o baú, com uma pequena
// animação, e mostra as task coins e o item que saíram.

const ORDER: ItemRarity[] = ['legendary', 'mystic', 'rare', 'common']
const EQUIP_SLOTS: string[] = ['weapon', 'shield', 'helmet', 'armor']

export function ChestsSection() {
  const chests = useGameStore((s) => s.chests)
  const [opening, setOpening] = useState<GameChest | null>(null)
  const sorted = [...chests].sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity))

  return (
    <div className="flex flex-col gap-3 px-5">
      <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Baús · {chests.length}</p>
      {chests.length === 0 ? (
        <div className="ui-card flex items-center gap-3 rounded-xl border border-border-soft bg-surface p-4">
          <span className="opacity-40">
            <PixelArtView art={chestArt('common')} scale={3} />
          </span>
          <p className="text-sm text-text-muted">Nenhum baú guardado. Conclua tarefas no prazo: quanto maior a prioridade, mais chance de baú (e de baú raro).</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {sorted.map((chest) => (
            <button
              key={chest.id}
              type="button"
              onClick={() => setOpening(chest)}
              aria-label={`Abrir ${CHEST_LABELS[chest.rarity].toLowerCase()}`}
              data-chest={chest.rarity}
              className="ui-card flex flex-col items-center gap-1.5 rounded-xl border-2 bg-surface px-2 py-3 transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              style={{ borderColor: RARITY_COLORS[chest.rarity] }}
            >
              <PixelArtView art={chestArt(chest.rarity)} scale={3} />
              <span className="text-[11px] font-semibold" style={{ color: RARITY_COLORS[chest.rarity] }}>
                {RARITY_LABELS[chest.rarity]}
              </span>
            </button>
          ))}
        </div>
      )}
      <ChestOpenSheet chest={opening} onClose={() => setOpening(null)} />
    </div>
  )
}

export function ChestOpenSheet({ chest, onClose }: { chest: GameChest | null; onClose: () => void }) {
  const openChest = useGameStore((s) => s.openChest)
  const equip = useGameStore((s) => s.equip)
  const equipment = useGameStore((s) => s.profile?.equipment)
  const soundEnabled = useGameStore((s) => s.profile?.soundEnabled ?? true)
  const reduceMotion = useReducedMotion()
  const [phase, setPhase] = useState<'closed' | 'opening' | 'opened' | 'error'>('closed')
  const [result, setResult] = useState<ChestContents | null>(null)
  const [shownChest, setShownChest] = useState<GameChest | null>(null)

  // Novo baú escolhido: volta ao começo.
  if (chest && chest !== shownChest) {
    setShownChest(chest)
    setPhase('closed')
    setResult(null)
  }

  async function open() {
    if (!chest) return
    setPhase('opening')
    const [contents] = await Promise.all([openChest(chest.id), new Promise((resolve) => window.setTimeout(resolve, reduceMotion ? 0 : 900))])
    if (!contents) {
      setPhase('error')
      return
    }
    setResult(contents)
    setPhase('opened')
    if (soundEnabled) playChest()
  }

  const rarity = shownChest?.rarity ?? 'common'
  const item = itemByCode(result?.item)
  const slot = item && EQUIP_SLOTS.includes(item.category) ? (item.category as EquipSlot) : null

  return (
    <Sheet open={Boolean(chest)} onClose={onClose} title={CHEST_LABELS[rarity]}>
      <div className="flex flex-col items-center gap-5 pb-2 text-center">
        <motion.div
          animate={phase === 'opening' && !reduceMotion ? { rotate: [0, -6, 6, -6, 6, 0], y: [0, -2, 0, -2, 0, 0] } : { rotate: 0 }}
          transition={phase === 'opening' ? { duration: 0.45, repeat: 1 } : undefined}
          className="relative flex items-center justify-center py-3"
        >
          {phase === 'opened' && (
            <motion.span
              aria-hidden
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 0.55, scale: 1 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="absolute h-36 w-36 rounded-full blur-2xl"
              style={{ backgroundColor: RARITY_COLORS[rarity] }}
            />
          )}
          <span className="relative">
            <PixelArtView art={chestArt(rarity, phase === 'opened')} scale={7} />
          </span>
        </motion.div>

        {phase === 'opened' && result ? (
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="flex w-full flex-col items-center gap-3">
            <p className="text-lg font-bold text-text" data-chest-coins>
              <CoinAmount value={result.coins} size="md" /> <span className="text-sm font-semibold text-text-muted">task coins</span>
            </p>
            {item && (
              <div className={cn('ui-card flex w-full items-center gap-3 rounded-xl border-2 bg-surface p-3 text-left')} style={{ borderColor: RARITY_COLORS[item.rarity] }} data-chest-item={item.code}>
                <span className="flex h-14 w-12 shrink-0 items-center justify-center">
                  <ItemIcon code={item.code} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text">{item.name}</p>
                  <p className="text-[11px] font-semibold" style={{ color: RARITY_COLORS[item.rarity] }}>
                    {RARITY_LABELS[item.rarity]}
                    {item.power > 0 && <span className="text-text-faint"> · Poder {item.power}</span>}
                  </p>
                </div>
                {slot && equipment?.[slot] !== item.code && (
                  <Button size="sm" variant="secondary" onClick={() => void equip(slot, item.code)}>
                    Equipar
                  </Button>
                )}
              </div>
            )}
            <Button fullWidth onClick={onClose}>
              Pegar
            </Button>
          </motion.div>
        ) : phase === 'error' ? (
          <div className="flex w-full flex-col gap-3">
            <p className="text-sm text-danger">Não foi possível abrir o baú. Tente de novo.</p>
            <Button fullWidth onClick={() => void open()}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <Button fullWidth onClick={() => void open()} disabled={phase === 'opening'}>
            {phase === 'opening' ? 'Abrindo…' : 'Abrir baú'}
          </Button>
        )}
      </div>
    </Sheet>
  )
}
