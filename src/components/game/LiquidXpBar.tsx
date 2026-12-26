import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { levelForXp, levelProgress, type LevelTier } from '@/lib/game'
import { cn } from '@/lib/utils'

// Barra de XP pixelada com líquido: moldura com cantos em degrau, líquido com
// reflexo correndo, onda na ponta em 4 quadros e bolhas. Ao passar o mouse (ou
// tocar), a onda acelera, um brilho varre a barra e a moldura ganha um halo.
// Tudo desenhado em "pixels" de um SVG, para ficar nítido em qualquer tela.

const SIZES = {
  sm: { px: 2, rows: 11 },
  md: { px: 3, rows: 12 },
} as const

// Quanto cada uma das 4 colunas da ponta desce, da ponta para trás, por quadro.
const WAVE = [
  [2, 1, 0, 0],
  [3, 2, 1, 0],
  [2, 2, 1, 0],
  [1, 1, 0, 0],
]

// Respingos à frente da onda, por quadro: [coluna depois da ponta, linha].
const SPRAY: [number, number][][] = [[[2, 1]], [[2, 0], [3, 2]], [[3, 1]], []]

interface Pixel {
  x: number
  y: number
  w: number
  h: number
  fill: string
  opacity?: number
}

function colors(tier: LevelTier) {
  return {
    light: `var(--color-game-${tier}-light)`,
    base: `var(--color-game-${tier})`,
    dark: `var(--color-game-${tier}-dark)`,
  }
}

const INK = 'var(--color-game-ink)'
const CREAM = 'var(--color-game-cream)'
const CREAM_SHADE = 'var(--color-game-cream-shade)'
const TROUGH = 'var(--color-game-trough)'
const TROUGH_SHADE = 'var(--color-game-trough-shade)'

function mod(value: number, by: number) {
  return ((value % by) + by) % by
}

function draw(cols: number, rows: number, ratio: number, tier: LevelTier, tick: number, active: boolean, shineX: number | null): Pixel[] {
  const c = colors(tier)
  const p: Pixel[] = []
  const rect = (x: number, y: number, w: number, h: number, fill: string, opacity?: number) => {
    if (w > 0 && h > 0) p.push({ x, y, w, h, fill, opacity })
  }

  // Moldura: contorno escuro com cantos em degrau, aro creme e linha interna.
  rect(1, 0, cols - 2, 1, INK)
  rect(1, rows - 1, cols - 2, 1, INK)
  rect(0, 1, 1, rows - 2, INK)
  rect(cols - 1, 1, 1, rows - 2, INK)
  for (const [x, y] of [[1, 1], [cols - 2, 1], [1, rows - 2], [cols - 2, rows - 2]] as const) rect(x, y, 1, 1, INK)
  rect(2, 1, cols - 4, 1, CREAM)
  rect(1, 2, 1, rows - 4, CREAM)
  rect(2, rows - 2, cols - 4, 1, CREAM_SHADE)
  rect(cols - 2, 2, 1, rows - 4, CREAM_SHADE)
  rect(2, 2, cols - 4, 1, INK)
  rect(2, rows - 3, cols - 4, 1, INK)
  rect(2, 3, 1, rows - 6, INK)
  rect(cols - 3, 3, 1, rows - 6, INK)

  // Fundo do tubo.
  const x0 = 3
  const y0 = 3
  const width = cols - 6
  const height = rows - 6
  rect(x0, y0, width, height, TROUGH)
  rect(x0, y0, width, 1, TROUGH_SHADE)

  const filled = ratio <= 0 ? 0 : Math.max(1, Math.min(width, Math.round(ratio * width)))
  if (filled === 0) return p

  const frame = mod(tick, 4)
  const waveCols = filled < width ? Math.min(4, filled) : 0
  const bodyWidth = filled - waveCols

  // Corpo do líquido: topo claro, base escura.
  rect(x0, y0, bodyWidth, height, c.base)
  rect(x0, y0, bodyWidth, 1, c.light)
  rect(x0, y0 + height - 1, bodyWidth, 1, c.dark)

  // Onda na ponta.
  const front = x0 + filled - 1
  for (let i = 0; i < waveCols; i++) {
    const x = front - i
    const drop = Math.min(height - 2, WAVE[frame]![i]!)
    rect(x, y0 + drop, 1, height - drop, c.base)
    rect(x, y0 + drop, 1, 1, c.light)
    rect(x, y0 + height - 1, 1, 1, c.dark)
  }

  // Reflexo em zigue-zague correndo para a direita.
  for (let x = x0 + 1; x < x0 + bodyWidth - 1; x++) {
    const m = mod(x - x0 - tick, 12)
    if (m < 5) rect(x, y0 + 1, 1, 1, CREAM, 0.75)
    else if (m < 7 && height > 4) rect(x, y0 + 2, 1, 1, CREAM, 0.55)
  }

  // Bolhas subindo.
  const bubbles = active ? [0.18, 0.42, 0.63, 0.82] : [0.3, 0.65]
  bubbles.forEach((at, index) => {
    const x = x0 + Math.floor(bodyWidth * at)
    if (x <= x0 || x >= x0 + bodyWidth - 1) return
    const y = y0 + height - 2 - mod(tick + index * 3, height - 2)
    if (y > y0) rect(x, y, 1, 1, c.light, 0.9)
  })

  // Respingos à frente da onda (só quando a barra não está cheia).
  if (filled < width) {
    for (const [dx, dy] of SPRAY[frame]!) {
      if (front + dx < x0 + width) rect(front + dx, y0 + dy, 1, 1, c.light, active ? 1 : 0.7)
    }
  }

  // Brilho diagonal que varre o líquido no hover.
  if (shineX !== null) {
    for (let row = 0; row < height; row++) {
      for (let k = 0; k < 2; k++) {
        const x = shineX + (height - 1 - row) + k
        if (x >= x0 && x < x0 + filled) rect(x, y0 + row, 1, 1, CREAM, k === 0 ? 0.6 : 0.35)
      }
    }
  }

  return p
}

interface LiquidXpBarProps {
  xp: number
  size?: 'sm' | 'md'
  className?: string
}

export function LiquidXpBar({ xp, size = 'md', className }: LiquidXpBarProps) {
  const { px, rows } = SIZES[size]
  const reduceMotion = useReducedMotion()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(0)
  const [tick, setTick] = useState(0)
  const [active, setActive] = useState(false)
  const [shineStart, setShineStart] = useState<number | null>(null)
  const progress = levelProgress(xp)
  // O que está desenhado agora (anima até `progress` quando o XP muda).
  const [shown, setShown] = useState({ ratio: progress.ratio, tier: progress.tier })
  const [filling, setFilling] = useState(false)
  const previousXp = useRef(xp)
  const touchTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const element = wrapperRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setCols(Math.max(24, Math.floor(entry!.contentRect.width / px)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [px])

  // Relógio da animação: devagar em repouso, rápido no hover.
  useEffect(() => {
    if (reduceMotion) return
    const id = window.setInterval(() => setTick((t) => t + 1), active || filling ? 90 : 220)
    return () => window.clearInterval(id)
  }, [active, filling, reduceMotion])

  // XP mudou: o líquido sobe (ou desce). Ao subir de nível, enche até o fim,
  // esvazia e começa a encher na cor da nova faixa.
  useEffect(() => {
    const from = previousXp.current
    previousXp.current = xp
    if (from === xp) return
    const target = levelProgress(xp)
    if (reduceMotion) return
    const start = levelProgress(from)
    const leveledUp = levelForXp(xp) > levelForXp(from)
    let raf = 0
    let pause: number | undefined
    let cancelled = false

    function tween(fromRatio: number, toRatio: number, tier: LevelTier, duration: number, done?: () => void) {
      const began = performance.now()
      const step = (now: number) => {
        if (cancelled) return
        const t = Math.min(1, (now - began) / duration)
        const eased = 1 - (1 - t) ** 3
        setShown({ ratio: fromRatio + (toRatio - fromRatio) * eased, tier })
        setFilling(t < 1)
        if (t < 1) raf = requestAnimationFrame(step)
        else done?.()
      }
      raf = requestAnimationFrame(step)
    }

    if (leveledUp) {
      tween(start.ratio, 1, start.tier, 550, () => {
        pause = window.setTimeout(() => {
          tween(0, target.ratio, target.tier, 650)
        }, 250)
      })
    } else {
      tween(start.ratio, target.ratio, target.tier, 650)
    }
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.clearTimeout(pause)
      setFilling(false)
      setShown({ ratio: target.ratio, tier: target.tier })
    }
  }, [xp, reduceMotion])

  function activate() {
    setActive(true)
    setShineStart(tick)
  }

  function deactivate() {
    setActive(false)
    setShineStart(null)
  }

  // O brilho atravessa a barra e recomeça enquanto o mouse estiver em cima.
  const width = cols - 6
  const sweep = width + rows + 8
  const shineX = active && shineStart !== null && !reduceMotion ? 3 - rows + mod((tick - shineStart) * 3, sweep) : null
  const drawn = reduceMotion ? progress : shown
  const pixels = cols > 0 ? draw(cols, rows, drawn.ratio, drawn.tier, reduceMotion ? 0 : tick, active, shineX) : []
  const glow = colors(drawn.tier).light

  return (
    <div
      ref={wrapperRef}
      role="progressbar"
      tabIndex={0}
      aria-label={progress.max ? `Nível ${progress.level}: nível máximo` : `Nível ${progress.level}: ${progress.into} de ${progress.span} XP`}
      aria-valuemin={0}
      aria-valuemax={progress.span}
      aria-valuenow={progress.into}
      onPointerEnter={(event) => event.pointerType === 'mouse' && activate()}
      onPointerLeave={(event) => event.pointerType === 'mouse' && deactivate()}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse') return
        activate()
        window.clearTimeout(touchTimer.current)
        touchTimer.current = window.setTimeout(deactivate, 2500)
      }}
      onFocus={activate}
      onBlur={deactivate}
      className={cn('relative w-full select-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent', className)}
      style={{ height: rows * px }}
    >
      <svg
        width={cols * px}
        height={rows * px}
        viewBox={`0 0 ${Math.max(cols, 1)} ${rows}`}
        shapeRendering="crispEdges"
        aria-hidden
        className={cn('block transition-[filter] duration-200', filling && !reduceMotion && 'animate-[game-bar-shake_0.24s_steps(2)_infinite]')}
        style={{ filter: active ? `drop-shadow(0 0 ${px * 2}px ${glow})` : undefined }}
      >
        {pixels.map((pixel, index) => (
          <rect key={index} x={pixel.x} y={pixel.y} width={pixel.w} height={pixel.h} fill={pixel.fill} opacity={pixel.opacity} />
        ))}
      </svg>
      {active && (
        <div
          className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap bg-game-ink px-2.5 py-1 text-[11px] font-semibold text-game-cream"
          style={{ clipPath: 'polygon(0 3px, 3px 3px, 3px 0, calc(100% - 3px) 0, calc(100% - 3px) 3px, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 3px calc(100% - 3px), 0 calc(100% - 3px))' }}
        >
          {progress.max ? 'Nível máximo' : `${progress.into} / ${progress.span} XP · faltam ${progress.toNext}`}
        </div>
      )}
    </div>
  )
}
