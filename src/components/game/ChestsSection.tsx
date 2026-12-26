import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { CoinAmount } from '@/components/game/CoinAmount'
import { ItemIcon, PixelArtView } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { chestArt } from '@/lib/gameItemArt'
import { CHEST_LABELS, groupLoot, RARITY_COLORS, RARITY_LABELS, RARITY_ORDER, type EquipSlot, type ItemRarity, type LootItem } from '@/lib/gameShop'
import { playChest } from '@/lib/gameSound'
import { useGameStore, type ChestLoot } from '@/store/gameStore'

// Baús guardados na tela do companheiro: um toque já abre o baú, guarda o que
// saiu e mostra as task coins e o item. "Abrir todos" faz o mesmo com todos de
// uma vez, somando os itens iguais.

// O que abrir. Cada toque cria um objeto novo, então dá para abrir de novo o
// mesmo baú depois de um erro.
export interface ChestTarget {
  // null: todos os baús guardados.
  id: string | null
  // Raridade do baú desenhado (o mais raro, ao abrir todos).
  rarity: ItemRarity
  count: number
}

const EQUIP_SLOTS: string[] = ['weapon', 'shield', 'helmet', 'armor']

export function ChestsSection() {
  const chests = useGameStore((s) => s.chests)
  const [opening, setOpening] = useState<ChestTarget | null>(null)
  const sorted = [...chests].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity))

  return (
    <div className="flex flex-col gap-3 px-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">Baús · {chests.length}</p>
        {chests.length > 1 && (
          <Button size="sm" variant="secondary" onClick={() => setOpening({ id: null, rarity: sorted[0]!.rarity, count: chests.length })}>
            Abrir todos
          </Button>
        )}
      </div>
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
              onClick={() => setOpening({ id: chest.id, rarity: chest.rarity, count: 1 })}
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
      <ChestOpenSheet target={opening} onClose={() => setOpening(null)} />
    </div>
  )
}

// Abre sozinho assim que recebe um alvo. O que sai já fica guardado na conta:
// fechar a telinha, até no meio da animação, não perde nada.
export function ChestOpenSheet({ target, onClose }: { target: ChestTarget | null; onClose: () => void }) {
  const openChest = useGameStore((s) => s.openChest)
  const openAllChests = useGameStore((s) => s.openAllChests)
  const reduceMotion = useReducedMotion()
  const [phase, setPhase] = useState<'opening' | 'opened' | 'error'>('opening')
  const [loot, setLoot] = useState<ChestLoot | null>(null)
  // Continua na tela enquanto a telinha some, já sem `target`.
  const [shown, setShown] = useState<ChestTarget | null>(null)
  // O que está sendo aberto agora: não abre duas vezes e ignora a resposta de
  // uma telinha que já foi fechada.
  const current = useRef<ChestTarget | null>(null)

  if (target && target !== shown) {
    setShown(target)
    setPhase('opening')
    setLoot(null)
  }

  async function open(chest: ChestTarget) {
    const [result] = await Promise.all([
      chest.id === null ? openAllChests() : openChest(chest.id),
      new Promise((resolve) => window.setTimeout(resolve, reduceMotion ? 0 : 500)),
    ])
    if (current.current !== chest) return
    setLoot(result)
    setPhase(result ? 'opened' : 'error')
    if (result && (useGameStore.getState().profile?.soundEnabled ?? true)) playChest()
  }

  useEffect(() => {
    if (current.current === target) return
    current.current = target
    if (target) void open(target)
  })

  const rarity = shown?.rarity ?? 'common'
  const all = shown?.id === null
  const count = loot?.count ?? shown?.count ?? 0
  const items = groupLoot(loot?.items ?? [])
  const title = !all ? CHEST_LABELS[rarity] : phase === 'opened' ? (count === 1 ? '1 baú aberto' : `${count} baús abertos`) : 'Abrir todos os baús'

  return (
    <Sheet open={Boolean(target)} onClose={onClose} title={title}>
      <div className="flex flex-col items-center gap-5 pb-2 text-center">
        <motion.div
          animate={phase === 'opening' && !reduceMotion ? { rotate: [0, -6, 6, -6, 6, 0], y: [0, -2, 0, -2, 0, 0] } : { rotate: 0, y: 0 }}
          transition={phase === 'opening' ? { duration: 0.45, repeat: Infinity } : undefined}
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
            <PixelArtView art={chestArt(rarity, phase === 'opened')} scale={all ? 5 : 7} />
          </span>
        </motion.div>

        {phase === 'opened' && loot ? (
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="flex w-full flex-col items-center gap-3">
            <p className="text-lg font-bold text-text" data-chest-coins>
              <CoinAmount value={loot.coins} size="md" /> <span className="text-sm font-semibold text-text-muted">task coins</span>
            </p>
            {all && (
              <p className="w-full px-1 text-left text-xs font-bold uppercase tracking-wide text-text-faint" data-chest-total>
                Itens · {loot.items.length}
              </p>
            )}
            {items.map((entry) => (
              <LootRow key={entry.item.code} {...entry} />
            ))}
            {all && items.length === 0 && <p className="text-sm text-text-muted">Nenhum item desta vez, só task coins.</p>}
            <p className="text-xs text-text-faint">Tudo já foi guardado. Toque fora para sair.</p>
          </motion.div>
        ) : phase === 'error' ? (
          <div className="flex w-full flex-col gap-3">
            <p className="text-sm text-danger">{all ? 'Não foi possível abrir os baús.' : 'Não foi possível abrir o baú.'} Tente de novo.</p>
            <Button
              fullWidth
              onClick={() => {
                if (!target) return
                setPhase('opening')
                void open(target)
              }}
            >
              Tentar de novo
            </Button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-text-muted">Abrindo…</p>
        )}
      </div>
    </Sheet>
  )
}

function LootRow({ item, quantity }: LootItem) {
  const equip = useGameStore((s) => s.equip)
  const equipment = useGameStore((s) => s.profile?.equipment)
  const slot = EQUIP_SLOTS.includes(item.category) ? (item.category as EquipSlot) : null

  return (
    <div className="ui-card flex w-full items-center gap-3 rounded-xl border-2 bg-surface p-3 text-left" style={{ borderColor: RARITY_COLORS[item.rarity] }} data-chest-item={item.code}>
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
      {quantity > 1 && (
        <span className="shrink-0 text-lg font-bold tabular-nums text-text" data-chest-quantity>
          ×{quantity}
        </span>
      )}
      {slot && equipment?.[slot] !== item.code && (
        <Button size="sm" variant="secondary" onClick={() => void equip(slot, item.code)}>
          Equipar
        </Button>
      )}
    </div>
  )
}
