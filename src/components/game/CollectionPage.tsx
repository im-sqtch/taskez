import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CoinAmount } from '@/components/game/CoinAmount'
import { ItemIcon } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { CATEGORY_LABELS, dismantleValue, GAME_ITEMS, RARITY_COLORS, RARITY_LABELS, type GameItem, type ItemCategory } from '@/lib/gameShop'
import { cn } from '@/lib/utils'
import { confirmAction } from '@/store/confirmStore'
import { useGameStore } from '@/store/gameStore'

// Coleção: um álbum com todos os itens do jogo, mostrando os que faltam.
// Repetidos podem ser desmontados por 10% do valor em task coins.

const ORDER: ItemCategory[] = ['weapon', 'shield', 'helmet', 'armor', 'relic', 'utility', 'companion', 'accessory', 'palette', 'sound', 'music']
// O pergaminho de proteção é consumível: não entra no álbum.
const COLLECTIBLE = GAME_ITEMS.filter((entry) => entry.category !== 'consumable')

export function CollectionPage() {
  const navigate = useNavigate()
  const inventory = useGameStore((s) => s.inventory)
  const dismantle = useGameStore((s) => s.dismantle)
  const owned = COLLECTIBLE.filter((entry) => (inventory[entry.code] ?? 0) > 0).length

  function askToDismantle(entry: GameItem) {
    const value = dismantleValue(entry)
    confirmAction({
      title: `Desmontar ${entry.name}?`,
      description: `Um repetido vira ${value} TC. Você continua com ${(inventory[entry.code] ?? 1) - 1}.`,
      confirmLabel: 'Desmontar',
      onConfirm: () => void dismantle(entry.code),
    })
  }

  return (
    <div className="flex flex-col gap-6 pb-6 lg:mx-auto lg:w-full lg:max-w-3xl">
      <header className="sticky top-0 z-20 -mb-4 flex items-center gap-3 bg-base px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-4">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-muted">
          <ArrowLeft size={19} />
        </button>
        <h1 className="flex-1 text-2xl font-bold text-text">Coleção</h1>
        <Button variant="secondary" size="sm" onClick={() => navigate('/shop')}>
          Loja
        </Button>
      </header>

      <div className="px-5">
        <Card className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-text" data-collection-count>
            {owned} de {COLLECTIBLE.length} itens
          </p>
          <ProgressBar value={(owned / COLLECTIBLE.length) * 100} />
          <p className="text-xs text-text-muted">Lendários só saem de baú. Repetidos podem virar task coins.</p>
        </Card>
      </div>

      {ORDER.map((category) => (
        <section key={category} className="flex flex-col gap-3 px-5">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-text-faint">{CATEGORY_LABELS[category]}</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {COLLECTIBLE.filter((entry) => entry.category === category).map((entry) => {
              const quantity = inventory[entry.code] ?? 0
              const has = quantity > 0
              return (
                <div
                  key={entry.code}
                  data-collection-item={entry.code}
                  data-owned={has ? 'true' : 'false'}
                  className={cn('ui-card relative flex flex-col items-center gap-1.5 rounded-xl border bg-surface p-2.5 text-center', !has && 'border-dashed')}
                  style={{ borderColor: has ? RARITY_COLORS[entry.rarity] : undefined }}
                  title={has ? entry.description : 'Ainda não encontrado'}
                >
                  {quantity > 1 && <span className="absolute right-1.5 top-1.5 rounded-full bg-surface-alt px-1.5 text-[10px] font-bold text-text-muted">×{quantity}</span>}
                  <span className="flex h-16 items-center justify-center">
                    <ItemIcon code={entry.code} muted={!has} />
                  </span>
                  <span className={cn('line-clamp-2 text-[11px] font-semibold leading-tight', has ? 'text-text' : 'text-text-faint')}>{has ? entry.name : '???'}</span>
                  <span className="text-[10px] font-semibold" style={{ color: RARITY_COLORS[entry.rarity] }}>
                    {RARITY_LABELS[entry.rarity]}
                  </span>
                  {quantity > 1 && (
                    <button
                      type="button"
                      onClick={() => askToDismantle(entry)}
                      className="mt-0.5 flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-text-muted transition-colors hover:bg-surface-alt hover:text-accent"
                      aria-label={`Desmontar ${entry.name} por ${dismantleValue(entry)} task coins`}
                    >
                      Desmontar <CoinAmount value={dismantleValue(entry)} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
