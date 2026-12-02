import { useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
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
  className?: string
}

export function CompanionSprite({ model, anim, accessory, equipment, scale = 3, className }: CompanionSpriteProps) {
  const reduceMotion = useReducedMotion()
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (reduceMotion) return
    const id = window.setInterval(() => setFrame((f) => f + 1), SPEED[anim])
    return () => window.clearInterval(id)
  }, [anim, reduceMotion])

  const shown = reduceMotion ? (anim === 'sleep' ? 1 : 0) : frame
  const pixels = useMemo(() => {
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
  }, [model, anim, shown, accessory, equipment])

  return (
    <svg
      width={VIEW_W * scale}
      height={VIEW_H * scale}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
    >
      {pixels.map((pixel, index) => (
        <rect key={index} x={pixel.x} y={pixel.y} width={pixel.w} height={1} fill={pixel.fill} />
      ))}
    </svg>
  )
}
