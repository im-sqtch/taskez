import { Music } from 'lucide-react'
import { useId } from 'react'
import { CompanionSprite } from '@/components/game/CompanionSprite'
import type { CompanionAccessory, CompanionModel } from '@/lib/companionSprites'
import { ARMOR_STYLES, armorIcon, cassetteArt, FLAME_ART, HELMET_ART, ICON_ART, SHIELD_ART, WEAPON_ART, type PixelArt } from '@/lib/gameItemArt'
import { itemByCode } from '@/lib/gameShop'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/store/gameStore'

type Pixel = { char: string; x: number; y: number }

function pixelsOf(rows: string[]): Pixel[] {
  return rows.flatMap((row, y) => [...row].map((char, x) => ({ char, x, y })).filter((pixel) => pixel.char !== '.'))
}

// Desenha uma arte de pixels (SVG nítido em qualquer tamanho).
export function PixelArtView({
  art,
  scale = 3,
  hair = '#6b4a2f',
  className,
  shineDelay,
  animate,
  bob,
}: {
  art: PixelArt
  scale?: number
  hair?: string
  className?: string
  // Com valor, uma faixa de brilho atravessa o sprite a cada 5 s, começando
  // depois desse atraso (em segundos).
  shineDelay?: number
  // Alterna os quadros de art.frames sem parar.
  animate?: boolean
  // Dá um pulinho de 1 pixel de vez em quando (reserva 1 pixel acima).
  bob?: boolean
}) {
  const clipId = useId()
  const width = art.rows[0]?.length ?? 0
  const height = art.rows.length
  const pixels = pixelsOf(art.rows)
  const top = bob ? 1 : 0
  const fill = (char: string) => (char === 'H' ? art.handColor ?? art.palette.o : char === 'h' ? hair : art.palette[char])
  const draw = (list: Pixel[]) => list.map(({ char, x, y }) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill(char)} />)
  const frames = animate && art.frames?.length ? [art.rows, ...art.frames] : null

  return (
    <svg
      width={width * scale}
      height={(height + top) * scale}
      viewBox={`0 ${-top} ${width} ${height + top}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
    >
      <g className={bob ? 'game-sprite-bob' : undefined}>
        {frames
          ? frames.map((rows, index) => (
              <g key={index} className="game-sprite-frame" data-frame={index} style={{ animationDelay: `${-((frames.length - index) % frames.length) * 0.2}s` }}>
                {draw(pixelsOf(rows))}
              </g>
            ))
          : draw(pixels)}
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
      </g>
    </svg>
  )
}

// Chama da sequência; apagada (cinza) quando não está acesa.
export function StreakFlame({ scale = 1, muted }: { scale?: number; muted?: boolean }) {
  return <PixelArtView art={FLAME_ART} scale={scale} animate={!muted} className={cn('shrink-0', muted && 'opacity-50 grayscale')} />
}

// Amostra das cores de cada paleta do tema game.
const PALETTE_SWATCH: Record<string, string[]> = {
  dungeon: ['#16140f', '#24211a', '#5f8a34', '#f1ead6'],
  ocean: ['#0a1230', '#131e48', '#1d8fc4', '#e8f1fb'],
  moonlight: ['#13102a', '#1f1a40', '#9a7ed8', '#efebfb'],
  night_forest: ['#0e1024', '#191d38', '#8e6fe0', '#eceafa'],
  space: ['#080a1e', '#131538', '#8a3dff', '#eceaff'],
  dreams: ['#0b1338', '#16205a', '#9b5cf0', '#eef3ff'],
  lofi_garden: ['#121914', '#1e2a21', '#e08a34', '#f3efe4'],
  dragon_lair: ['#061a1c', '#0f2c2e', '#7fae1c', '#eef7ea'],
  alchemist_lab: ['#14121e', '#221e33', '#3fae6a', '#f4efe6'],
  kingdom_village: ['#0d1822', '#172634', '#e0a03a', '#f3ede2'],
  forest_train: ['#111b19', '#1b2a27', '#e8843a', '#eef2ea'],
  wizard_tower: ['#ece6f6', '#fdfbff', '#8a3fc0', '#1d1640'],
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
  if (entry.category === 'music') return wrap(<PixelArtView art={cassetteArt(entry.rarity)} scale={scale} />)
  if (entry.category === 'companion') return wrap(<CompanionSprite model={entry.value_key as CompanionModel} anim="idle" scale={scale - 1 || 1} portrait />)
  if (entry.category === 'accessory') return wrap(<CompanionSprite model={avatar} anim="idle" accessory={entry.value_key as CompanionAccessory} scale={scale - 1 || 1} portrait />)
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
