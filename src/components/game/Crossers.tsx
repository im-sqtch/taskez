import { useEffect, useState } from 'react'
import { PixelArtView } from '@/components/game/ItemIcon'
import type { PixelArt } from '@/lib/gameItemArt'

// Um bando pequeno (por padrão 2 ou 3; `size` muda) que atravessa a cena a cada 25 a 45 s, entre as
// alturas top e bottom: passarinhos na Floresta, morcegos na Masmorra, um disco voador no Espaço. Com a
// aba escondida, não sai nenhum. `marker` vira um atributo data-<marker>.
export function Crossers({ art, marker, top, bottom, width, slowest = 34, size = 2 }: { art: PixelArt; marker: string; top: number; bottom: number; width: number; slowest?: number; size?: 1 | 2 }) {
  const [flock, setFlock] = useState<{ id: number; y: number; fromLeft: boolean; count: number; duration: number } | null>(null)
  useEffect(() => {
    let timer = 0
    let next = 1
    const spawn = () => {
      if (!document.hidden) setFlock({ id: next++, y: Math.random(), fromLeft: Math.random() < 0.5, count: size === 1 ? 1 : 2 + Math.round(Math.random()), duration: slowest - 10 + Math.random() * 10 })
      timer = window.setTimeout(spawn, 25000 + Math.random() * 20000)
    }
    timer = window.setTimeout(spawn, 4000)
    return () => window.clearTimeout(timer)
  }, [slowest, size])
  if (!flock) return null
  const members = Array.from({ length: flock.count }, (_, index) => ({ dx: index * 26 + (index % 2) * 6, dy: index * 11 - (index > 1 ? 18 : 0) }))
  return (
    <div
      key={flock.id}
      {...{ [`data-${marker}`]: '' }}
      className="decor-bird absolute left-0"
      style={{ top: top + flock.y * Math.max(0, bottom - top), '--fly': `${flock.duration}s`, '--from': flock.fromLeft ? '-90px' : `${width + 90}px`, '--to': flock.fromLeft ? `${width + 90}px` : '-90px' } as React.CSSProperties}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setFlock(null)
      }}
    >
      <div className="decor-bird-bob relative" style={{ transform: flock.fromLeft ? undefined : 'scaleX(-1)' }}>
        {members.map((member, index) => (
          <div key={index} className="absolute" style={{ left: -member.dx, top: member.dy }}>
            <PixelArtView art={art} scale={index === 0 ? 3 : 2} animate />
          </div>
        ))}
      </div>
    </div>
  )
}
