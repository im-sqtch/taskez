import { useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { ART_HEIGHT, ART_PER_GRID_PIXEL, companionArtFrame, companionArtHead, companionArtSources, companionArtWidth, hasCompanionArt } from '@/lib/companionArt'
import { COMPANIONS, companionFrame, SHARED_PALETTE, SPRITE_HEIGHT, SPRITE_WIDTH, type CompanionAccessory, type CompanionAnim, type CompanionEquipment, type CompanionModel } from '@/lib/companionSprites'

// Desenha um companheiro em pixels (SVG) e anima os 4 quadros da animação.

// Velocidade de cada animação (ms por quadro).
const SPEED: Record<CompanionAnim, number> = { idle: 420, walk: 150, celebrate: 200, sleep: 650 }

// Margem em volta do sprite para as partículas ("z" e brilhos) caberem.
const PAD_X = 3
const PAD_Y = 4
const VIEW_W = SPRITE_WIDTH + PAD_X * 2
const VIEW_H = SPRITE_HEIGHT + PAD_Y + 1

const Z_GLYPH = ['###', '..#', '.#.', '#..', '###']
const SPARK_GLYPH = ['.#.', '###', '.#.']

interface CompanionSpriteProps {
  model: CompanionModel
  anim: CompanionAnim
  accessory?: CompanionAccessory | null
  equipment?: CompanionEquipment
  // Tamanho de cada pixel na tela.
  scale?: number
  // Mostra só a cabeça (chapéu e rosto), recortada.
  portrait?: boolean
  // Para onde olha ao andar (os passos foram desenhados virados para a direita).
  facing?: 'left' | 'right'
  className?: string
}

// Linhas da grade antiga que cobrem chapéu e rosto.
const GRID_HEAD_ROWS = 14

export function CompanionSprite({ model, anim, accessory, equipment, scale = 3, portrait = false, facing = 'left', className }: CompanionSpriteProps) {
  const reduceMotion = useReducedMotion()
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (reduceMotion) return
    const id = window.setInterval(() => setFrame((f) => f + 1), SPEED[anim])
    return () => window.clearInterval(id)
  }, [anim, reduceMotion])

  const shown = reduceMotion ? (anim === 'sleep' ? 1 : 0) : frame
  const art = hasCompanionArt(model)
  const pixels = useMemo(() => {
    if (art) return []
    const frameData = companionFrame(model, anim, shown, accessory, equipment)
    const { rows, dy, particles, overlay } = frameData
    const palette = { ...SHARED_PALETTE, ...COMPANIONS[model].palette, ...frameData.palette }
    const rects: { x: number; y: number; w: number; fill: string }[] = []
    rows.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        const char = row[x]!
        let end = x + 1
        while (end < row.length && row[end] === char) end++
        if (char !== '.') rects.push({ x: x + PAD_X, y: y + PAD_Y + dy, w: end - x, fill: palette[char] ?? SHARED_PALETTE.o! })
        x = end
      }
    })
    for (const pixel of overlay) rects.push({ x: pixel.x + PAD_X, y: pixel.y + PAD_Y + dy, w: 1, fill: pixel.fill })
    for (const particle of particles) {
      const glyph = particle.kind === 'z' ? Z_GLYPH : SPARK_GLYPH
      const fill = particle.kind === 'z' ? 'var(--color-text-muted)' : 'var(--color-game-gold)'
      glyph.forEach((line, gy) =>
        [...line].forEach((char, gx) => {
          if (char === '#') rects.push({ x: particle.x + PAD_X + gx - 1, y: particle.y + PAD_Y + gy - 2, w: 1, fill })
        }),
      )
    }
    return rects
  }, [art, model, anim, shown, accessory, equipment])

  if (art) {
    // No retrato só a cabeça aparece: fica parado (respira e pisca), já que as
    // outras poses mudam a cabeça de lugar.
    const sprite = <ArtSprite model={model} anim={portrait ? 'idle' : anim} frame={shown} scale={scale} facing={facing} className={portrait ? undefined : className} />
    if (!portrait) return sprite
    const zoom = scale / ART_PER_GRID_PIXEL
    const head = companionArtHead(model)
    return (
      <span aria-hidden className={className} style={{ position: 'relative', display: 'inline-block', overflow: 'hidden', width: head.w * zoom, height: head.h * zoom }}>
        <span style={{ position: 'absolute', left: -head.x * zoom, top: -head.y * zoom }}>{sprite}</span>
      </span>
    )
  }

  const svg = (
    <svg
      width={VIEW_W * scale}
      height={VIEW_H * scale}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={portrait ? undefined : className}
    >
      {pixels.map((pixel, index) => (
        <rect key={index} x={pixel.x} y={pixel.y} width={pixel.w} height={1} fill={pixel.fill} />
      ))}
    </svg>
  )
  if (!portrait) return svg
  return (
    <span aria-hidden className={className} style={{ display: 'inline-block', overflow: 'hidden', width: VIEW_W * scale, height: (PAD_Y + GRID_HEAD_ROWS) * scale }}>
      {svg}
    </span>
  )
}

// Companheiro detalhado (imagens). Todos os quadros ficam montados, só o atual
// visível: assim a troca de quadro não pisca esperando a imagem carregar.
function ArtSprite({ model, anim, frame, scale, facing, className }: { model: CompanionModel; anim: CompanionAnim; frame: number; scale: number; facing: 'left' | 'right'; className?: string }) {
  const art = companionArtFrame(model, anim, frame)!
  const current = { ...art, flip: art.flip && facing === 'left' }
  const zoom = scale / ART_PER_GRID_PIXEL
  const width = companionArtWidth(model) * zoom
  const height = ART_HEIGHT * zoom
  // Reduzida, a arte fica suave; ampliada, com os pixels nítidos.
  const rendering = zoom >= 1 ? 'pixelated' : 'auto'
  return (
    <span aria-hidden className={className} style={{ position: 'relative', display: 'inline-block', width, height }}>
      {companionArtSources(model).map((src) => (
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width,
            height,
            imageRendering: rendering,
            visibility: src === current.src ? 'visible' : 'hidden',
            transform: `translateY(${current.dy * zoom}px)${current.flip ? ' scaleX(-1)' : ''}`,
          }}
        />
      ))}
      {anim === 'sleep' && <SleepZ size={Math.max(2, Math.round(3 * zoom * 2) / 2)} frame={frame} />}
    </span>
  )
}

function SleepZ({ size, frame }: { size: number; frame: number }) {
  const rects: React.ReactNode[] = []
  Z_GLYPH.forEach((line, y) => [...line].forEach((char, x) => char === '#' && rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />)))
  return (
    <svg
      width={3 * size}
      height={5 * size}
      viewBox="0 0 3 5"
      shapeRendering="crispEdges"
      fill="var(--color-text-muted)"
      style={{ position: 'absolute', right: 0, top: `${4 - (frame % 4) * 3}%` }}
    >
      {rects}
    </svg>
  )
}
