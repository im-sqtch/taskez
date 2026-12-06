import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { gaussian, useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'

// Animações presas à paisagem do acampamento da Floresta à noite
// (public/themes/night_forest-*.jpg): estrelas piscam, a Via Láctea brilha
// devagar, uma estrela cadente cruza o céu de vez em quando, a fogueira
// tremula e solta faíscas, a luz dela pulsa na barraca e no chão, e
// vaga-lumes rondam as árvores. Fica atrás do conteúdo, como na Floresta
// (TEMAS.md). Com "reduzir movimento", só a luz da fogueira, parada.

interface Landscape extends LandscapeSize {
  fire: [number, number]
  tent: [number, number]
  // Faixa da Via Láctea: de um ponto ao outro, e a largura.
  milky: { from: [number, number]; to: [number, number]; width: number }
  sky: [number, number]
  // Árvores onde rondam os vaga-lumes.
  trees: Array<[number, number]>
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  fire: [385, 628],
  tent: [505, 595],
  milky: { from: [90, 40], to: [560, 310], width: 150 },
  sky: [20, 300],
  trees: [[80, 470], [600, 470], [1190, 470], [1310, 420]],
}
const TALL: Landscape = {
  width: 736,
  height: 1104,
  fire: [428, 898],
  tent: [255, 860],
  milky: { from: [200, 500], to: [700, 130], width: 170 },
  sky: [20, 480],
  trees: [[125, 720], [125, 620]],
}

export function NightForestScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    stars: Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.3 ? 3 : 2, time: 2.5 + Math.random() * 4, delay: -Math.random() * 6 })),
    embers: Array.from({ length: 14 }, () => ({ x: gaussian() * 14, size: Math.random() < 0.35 ? 3 : 2, dx: gaussian() * 40, rise: 90 + Math.random() * 130, time: 2.6 + Math.random() * 2.6, delay: -Math.random() * 5 })),
    flies: Array.from({ length: 6 }, (_, index) => ({ tree: index, x: gaussian() * 60, y: gaussian() * 50, dx: (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 30), dy: -(10 + Math.random() * 25), drift: 10 + Math.random() * 10, pulse: 2.4 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [fireX, fireY] = at(...land.fire)
  const [tentX, tentY] = at(...land.tent)
  const fireGlow = 300 * scale
  const groundGlow = 620 * scale
  const tentGlow = 260 * scale
  const [milkyX0, milkyY0] = at(...land.milky.from)
  const [milkyX1, milkyY1] = at(...land.milky.to)
  const milkyLength = Math.hypot(milkyX1 - milkyX0, milkyY1 - milkyY0)
  const milkyAngle = (Math.atan2(milkyY1 - milkyY0, milkyX1 - milkyX0) * 180) / Math.PI
  return (
    <div aria-hidden data-night-forest-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz quente da fogueira no chão e na barraca. */}
      <div
        className={still ? 'decor-firelight-still absolute rounded-full' : 'decor-firelight absolute rounded-full'}
        style={{ left: fireX - groundGlow / 2, top: fireY - groundGlow * 0.22, width: groundGlow, height: groundGlow * 0.44 }}
      />
      {!still && (
        <>
          <div className="decor-firelight decor-firelight-slow absolute rounded-full" style={{ left: tentX - tentGlow / 2, top: tentY - tentGlow / 2, width: tentGlow, height: tentGlow }} />
          <div data-fire className="decor-flicker absolute rounded-full" style={{ left: fireX - fireGlow / 2, top: fireY - fireGlow / 2, width: fireGlow, height: fireGlow }} />
          {/* Via Láctea respirando devagar. */}
          <div
            className="decor-milky absolute"
            style={{ left: (milkyX0 + milkyX1) / 2 - milkyLength / 2, top: (milkyY0 + milkyY1) / 2 - (land.milky.width * scale) / 2, width: milkyLength, height: land.milky.width * scale, transform: `rotate(${milkyAngle}deg)` }}
          />
          {/* Estrelas que piscam no céu. */}
          {seeds.stars.map((star, index) => {
            const [left, top] = at(star.x * land.width, land.sky[0] + star.y * (land.sky[1] - land.sky[0]))
            return (
              <span
                key={index}
                data-star
                className="decor-twinkle absolute"
                style={{ left, top, width: star.size * 3, height: star.size * 3, '--twinkle': `${star.time}s`, animationDelay: `${star.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Faíscas subindo da fogueira. */}
          {seeds.embers.map((ember, index) => (
            <span
              key={index}
              data-ember
              className="decor-ember absolute"
              style={{ left: fireX + ember.x * scale, top: fireY - 20 * scale, width: ember.size, height: ember.size, '--ex': `${ember.dx * scale}px`, '--ey': `${-ember.rise * scale * 1.6}px`, '--ember-time': `${ember.time}s`, animationDelay: `${ember.delay}s` } as React.CSSProperties}
            />
          ))}
          {/* Vaga-lumes rondando as árvores. */}
          {seeds.flies.map((fly, index) => {
            const tree = land.trees[fly.tree % land.trees.length]!
            const [left, top] = at(tree[0] + fly.x, tree[1] + fly.y)
            return (
              <div
                key={index}
                data-firefly
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${fly.dx}px`, '--fy': `${fly.dy}px`, '--drift-time': `${fly.drift}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly" style={{ '--pulse': `${fly.pulse}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <ShootingStars top={at(0, land.sky[0])[1]} bottom={at(0, (land.sky[0] + land.sky[1]) / 2)[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}

// Uma estrela cadente a cada 18 a 35 s, na metade de cima do céu. Com a aba
// escondida, não sai nenhuma.
export function ShootingStars({ top, bottom, width }: { top: number; bottom: number; width: number }) {
  const [star, setStar] = useState<{ id: number; x: number; y: number; toLeft: boolean } | null>(null)
  useEffect(() => {
    let timer = 0
    let next = 1
    const spawn = () => {
      if (!document.hidden) setStar({ id: next++, x: 0.15 + Math.random() * 0.7, y: Math.random(), toLeft: Math.random() < 0.5 })
      timer = window.setTimeout(spawn, 18000 + Math.random() * 17000)
    }
    timer = window.setTimeout(spawn, 3000)
    return () => window.clearTimeout(timer)
  }, [])
  if (!star) return null
  return (
    <div
      key={star.id}
      data-shooting-star
      className="absolute"
      style={{ left: star.x * width, top: top + star.y * Math.max(0, bottom - top), transform: star.toLeft ? 'scaleX(-1)' : undefined }}
      onAnimationEnd={() => setStar(null)}
    >
      <span className="decor-shooting block" />
    </div>
  )
}
