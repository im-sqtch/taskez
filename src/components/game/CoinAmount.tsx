import { PixelArtView } from '@/components/game/ItemIcon'
import { COIN_ART } from '@/lib/gameItemArt'
import { cn } from '@/lib/utils'

// Valor em task coins com a moedinha pixelada.
export function CoinAmount({ value, size = 'sm', className }: { value: number; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 font-bold tabular-nums', className)} title={`${value} task coins`}>
      <PixelArtView art={COIN_ART} scale={size === 'md' ? 1.7 : 1.1} shineDelay={3.4} />
      {value}
      <span className="sr-only">task coins</span>
    </span>
  )
}
