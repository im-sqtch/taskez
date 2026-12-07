import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { DRAGONLING } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Lar do dragão (public/themes/dragon_lair-*.jpg):
// os olhos do dragão brilham e piscam devagar, a clareira em volta da menina
// respira, os vaga-lumes da imagem cintilam, luzinhas sobem do chão e, de vez
// em quando, um dragãozinho atravessa a tela. Fica atrás do conteúdo, como nos
// outros temas (TEMAS.md). Com "reduzir movimento", só a luz da clareira, parada.

interface Landscape extends LandscapeSize {
  eyes: Array<[number, number, number]>
  clearing: [number, number]
  fireflies: Array<[number, number]>
  ground: [number, number]
  air: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem. A vertical é
// um recorte da horizontal (x de 420 a 878), ampliado.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  eyes: [[690, 284, 70], [762, 300, 40]],
  clearing: [640, 610],
  fireflies: [[520, 168], [252, 283], [600, 242], [660, 212], [858, 264], [898, 412], [572, 404], [776, 437], [488, 467], [1336, 500], [85, 517], [242, 615], [210, 595], [1356, 268], [1320, 394], [300, 315]],
  ground: [430, 740],
  air: [80, 440],
}
const TALL: Landscape = {
  width: 800,
  height: 1341,
  eyes: [[472, 496, 70], [597, 524, 40]],
  clearing: [384, 1065],
  fireflies: [[175, 293], [314, 423], [419, 370], [765, 461], [265, 706], [622, 763], [119, 816]],
  ground: [780, 1320],
  air: [150, 760],
}

export function DragonLairScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    pulses: Array.from({ length: 16 }, () => ({ time: 2.4 + Math.random() * 3, delay: -Math.random() * 5 })),
    lights: Array.from({ length: 9 }, () => ({ x: 0.05 + Math.random() * 0.9, y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 30), dy: -(30 + Math.random() * 50), drift: 14 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [clearingX, clearingY] = at(...land.clearing)
  const clearingSize = 480 * scale
  const fireflyGlow = 46 * scale
  return (
    <div aria-hidden data-dragon-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz amarela da clareira em volta da menina. */}
      <div
        className={still ? 'decor-clearing decor-sun-still absolute rounded-full' : 'decor-clearing decor-sun absolute rounded-full'}
        style={{ left: clearingX - clearingSize / 2, top: clearingY - clearingSize / 2, width: clearingSize, height: clearingSize }}
      />
      {!still && (
        <>
          {/* Os olhos do dragão brilham e piscam devagar. */}
          {land.eyes.map(([x, y, size], index) => {
            const [left, top] = at(x, y)
            const glow = size * scale * 2
            return <span key={index} data-dragon-eye className="decor-eye absolute rounded-full" style={{ left: left - glow / 2, top: top - glow / 2, width: glow, height: glow }} />
          })}
          {/* Os vaga-lumes da imagem cintilam. */}
          {land.fireflies.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[index % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-firefly-glow
                className="decor-crystal decor-crystal-lime absolute rounded-full"
                style={{ left: left - fireflyGlow / 2, top: top - fireflyGlow / 2, width: fireflyGlow, height: fireflyGlow, '--pulse': `${pulse.time}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Luzinhas subindo do chão. */}
          {seeds.lights.map((light, index) => {
            const [left, top] = at(light.x * land.width, land.ground[0] + light.y * (land.ground[1] - land.ground[0]))
            return (
              <div
                key={index}
                data-lair-light
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${light.dx}px`, '--fy': `${light.dy}px`, '--drift-time': `${light.drift}s`, animationDelay: `${light.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-lime" style={{ '--pulse': `${light.pulse}s`, animationDelay: `${light.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <Crossers art={DRAGONLING} marker="dragonling" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} slowest={30} size={1} />
        </>
      )}
    </div>
  )
}
