import { Check } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ItemIcon } from '@/components/game/ItemIcon'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { EQUIP_SLOTS, equipmentPower, GAME_ITEMS, itemByCode, RARITY_COLORS, RARITY_LABELS, type EquipSlot } from '@/lib/gameShop'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/store/gameStore'

// Equipamento do companheiro: arma, escudo, elmo e armadura (aparecem nele)
// e o poder, que soma o que está equipado. Só para diversão.

export function EquipmentSection() {
  const navigate = useNavigate()
  const equipment = useGameStore((s) => s.profile?.equipment ?? {})
  const inventory = useGameStore((s) => s.inventory)
  const equip = useGameStore((s) => s.equip)
  const [choosing, setChoosing] = useState<EquipSlot | null>(null)
  const power = equipmentPower(equipment)
  const options = choosing ? GAME_ITEMS.filter((entry) => entry.category === choosing && (inventory[entry.code] ?? 0) > 0) : []
  const slotLabel = EQUIP_SLOTS.find((item) => item.slot === choosing)?.label

  return (
    <div className="flex flex-col gap-3 px-5">
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-bold uppercase tracking-wide text-text-faint">Equipamento</p>
        <p className="text-xs font-bold text-text-muted" data-power>
          Poder {power}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {EQUIP_SLOTS.map(({ slot, label }) => {
          const entry = itemByCode(equipment[slot])
          return (
            <button
              key={slot}
              type="button"
              onClick={() => setChoosing(slot)}
              aria-label={`${label}: ${entry ? entry.name : 'vazio'}`}
              className="ui-card flex items-center gap-2.5 rounded-xl border border-border-soft bg-surface p-2.5 text-left transition-colors hover:bg-surface-alt"
              style={entry ? { borderColor: RARITY_COLORS[entry.rarity] } : undefined}
            >
              <span className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg bg-surface-alt">
                {entry ? <ItemIcon code={entry.code} size="sm" /> : <span className="text-lg text-text-faint">+</span>}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-text-faint">{label}</span>
                <span className="block truncate text-xs font-semibold text-text">{entry ? entry.name : 'Vazio'}</span>
              </span>
            </button>
          )
        })}
      </div>

      <Sheet open={choosing !== null} onClose={() => setChoosing(null)} title={slotLabel ?? ''} subtitle="O que estiver equipado aparece no companheiro">
        {options.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <p className="text-sm text-text-muted">Você ainda não tem nada para este lugar. Compre na loja ou ganhe nos baús.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setChoosing(null)
                navigate('/shop')
              }}
            >
              Ir para a loja
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {options.map((entry) => {
              const selected = equipment[choosing!] === entry.code
              return (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => {
                    void equip(choosing!, selected ? null : entry.code)
                    setChoosing(null)
                  }}
                  className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors', selected ? 'bg-accent-soft' : 'hover:bg-surface')}
                >
                  <span className="flex h-12 w-10 shrink-0 items-center justify-center">
                    <ItemIcon code={entry.code} size="sm" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm font-semibold', selected ? 'text-accent' : 'text-text')}>{entry.name}</span>
                    <span className="block text-[11px] font-semibold" style={{ color: RARITY_COLORS[entry.rarity] }}>
                      {RARITY_LABELS[entry.rarity]} <span className="text-text-faint">· Poder {entry.power}</span>
                    </span>
                  </span>
                  {selected ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-accent">
                      <Check size={14} /> Tirar
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        )}
      </Sheet>
    </div>
  )
}
