import { Music } from 'lucide-react'
import { useId } from 'react'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import type { CompanionAccessory, CompanionModel } from '@/lib/companionSprites'
import { ARMOR_STYLES, armorIcon, FLAME_ART, HELMET_ART, ICON_ART, SHIELD_ART, WEAPON_ART, type PixelArt } from '@/lib/gameItemArt'
import { itemByCode } from '@/lib/gameShop'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/store/gameStore'

// Desenha uma arte de pixels (SVG nítido em qualquer tamanho).
export function PixelArtView({
  art,
  scale = 3,
  hair = '#6b4a2f',
  className,
  shineDelay,
}: {
  art: PixelArt
  scale?: number
  hair?: string
  className?: string
  // Com valor, uma faixa de brilho atravessa o sprite a cada 5 s, começando
  // depois desse atraso (em segundos).
  shineDelay?: number
}) {
  const clipId = useId()
  const width = art.rows[0]?.length ?? 0
  const height = art.rows.length
  const pixels = art.rows.flatMap((row, y) => [...row].map((char, x) => ({ char, x, y })).filter((pixel) => pixel.char !== '.'))
  return (
    <svg width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges" aria-hidden className={className}>
      {pixels.map(({ char, x, y }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={char === 'H' ? art.handColor ?? art.palette.o : char === 'h' ? hair : art.palette[char]} />
      ))}
      {shineDelay !== undefined && (
        <>
          <clipPath id={clipId}>
            {pixels.map(({ x, y }) => (
              <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />
            ))}
          </clipPath>
          <g clipPath={`url(#${clipId})`}>
            <polygon
              points={`0,0 3,0 ${3 - height},${height} ${-height},${height}`}
              fill="#ffffff"
              opacity={0.55}
              className="game-pixel-shine"
              style={{ '--shine-to': `${width + height}px`, animationDelay: `${shineDelay}s` } as React.CSSProperties}
            />
          </g>
        </>
      )}
    </svg>
  )
}

// Chama da sequência; apagada (cinza) quando não está acesa.
export function StreakFlame({ scale = 1, muted }: { scale?: number; muted?: boolean }) {
  return <PixelArtView art={FLAME_ART} scale={scale} shineDelay={muted ? undefined : 1.7} className={cn('shrink-0', muted && 'opacity-50 grayscale')} />
}

// Amostra das cores de cada paleta do tema game.
const PALETTE_SWATCH: Record<string, string[]> = {
  dungeon: ['#15171f', '#232736', '#c8553d', '#f3ead4'],
  ocean: ['#dde8eb', '#fbfdfd', '#1e6fa8', '#001929'],
}

// Ícone de qualquer item do jogo, do tamanho de um quadradinho de lista.
export function ItemIcon({ code, size = 'md', muted }: { code: string; size?: 'sm' | 'md' | 'lg'; muted?: boolean }) {
  const entry = itemByCode(code)
  const avatar = useGameStore((s) => s.profile?.avatar ?? 'broto')
  const scale = size === 'lg' ? 4 : size === 'md' ? 3 : 2
  if (!entry) return null
  const filter = muted ? 'grayscale(1) brightness(0.55) opacity(0.6)' : undefined
  const wrap = (node: React.ReactNode) => <span style={{ filter }} className="flex items-center justify-center">{node}</span>

  if (entry.category === 'weapon') return wrap(<PixelArtView art={WEAPON_ART[code]!} scale={scale} />)
  if (entry.category === 'shield') return wrap(<PixelArtView art={SHIELD_ART[code]!} scale={scale} />)
  if (entry.category === 'helmet') return wrap(<PixelArtView art={HELMET_ART[code]!} scale={scale - 1 || 1} />)
  if (entry.category === 'armor') return wrap(<PixelArtView art={armorIcon(ARMOR_STYLES[code]!)} scale={scale} />)
  if (entry.category === 'relic' || entry.category === 'utility' || entry.category === 'consumable') return wrap(<PixelArtView art={ICON_ART[code]!} scale={scale} />)
  if (entry.category === 'companion') return wrap(<CompanionSprite model={entry.value_key as CompanionModel} anim="idle" scale={scale - 1 || 1} />)
  if (entry.category === 'accessory') return wrap(<CompanionSprite model={avatar} anim="idle" accessory={entry.value_key as CompanionAccessory} scale={scale - 1 || 1} />)
  if (entry.category === 'palette')
    return wrap(
      <span className="grid grid-cols-2 overflow-hidden rounded-md border-2 border-game-ink">
        {PALETTE_SWATCH[entry.value_key!]!.map((color) => (
          <span key={color} className={size === 'sm' ? 'h-3 w-3' : 'h-5 w-5'} style={{ backgroundColor: color }} />
        ))}
      </span>,
    )
  return wrap(<Music size={size === 'sm' ? 16 : 22} className="text-text-muted" />)
}
