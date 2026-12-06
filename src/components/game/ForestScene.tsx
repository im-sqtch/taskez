import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { BIRD } from '@/lib/themeDecorArt'
import { clamp, gaussian, useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'

// Animações presas à paisagem do fundo da Floresta (public/themes/forest-*.jpg):
// o sol respira, raios de luz giram devagar no céu, o lago cintila, poeira dourada flutua
// na luz, vaga-lumes acendem perto do chão e, de vez em quando, um bando de
// passarinhos cruza o céu. Fica dentro do [data-app-bg], atrás do conteúdo,
// e acompanha o enquadramento da imagem (cover, alinhada embaixo), no
// computador (versão horizontal) e no celular (vertical). Com "reduzir
// movimento", só o brilho do sol, parado.

interface Landscape extends LandscapeSize {
  sun: [number, number]
  // Faixa do lago e o centro do reflexo do sol nele.
  lake: { x0: number; x1: number; y0: number; y1: number; glow: number }
  // Faixa do chão (vaga-lumes) e do céu (passarinhos).
  ground: [number, number]
  sky: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = { width: 1376, height: 768, sun: [713, 343], lake: { x0: 430, x1: 1000, y0: 522, y1: 566, glow: 735 }, ground: [590, 720], sky: [60, 230] }
const TALL: Landscape = { width: 800, height: 1342, sun: [432, 598], lake: { x0: 70, x1: 780, y0: 905, y1: 975, glow: 455 }, ground: [1010, 1250], sky: [120, 420] }

export function ForestScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita, em coordenadas da imagem (0 a 1 dentro de cada faixa).
  const [seeds] = useState(() => ({
    glints: Array.from({ length: 16 }, () => ({ x: gaussian(), y: Math.random(), width: 4 + Math.random() * 12, time: 2.2 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    motes: Array.from({ length: 16 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, size: Math.random() < 0.3 ? 3 : 2, dx: (Math.random() - 0.5) * 50, dy: -(25 + Math.random() * 45), time: 8 + Math.random() * 8, delay: -Math.random() * 16 })),
    flies: Array.from({ length: 5 }, () => ({ x: 0.05 + Math.random() * 0.9, y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40), dy: -(10 + Math.random() * 30), drift: 12 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [sunX, sunY] = at(...land.sun)
  const glowSize = 520 * scale
  const raysSize = 1500 * scale
  const lakeHeight = (land.lake.y1 - land.lake.y0) * scale
  return (
    <div aria-hidden data-forest-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: sunX - glowSize / 2, top: sunY - glowSize / 2, width: glowSize, height: glowSize }}
      />
      {!still && (
        <>
          {/* Raios de luz em leque acima do sol, girando bem devagar. */}
          <div className="absolute" style={{ left: sunX - raysSize / 2, top: sunY - raysSize / 2, width: raysSize, height: raysSize, clipPath: 'inset(0 0 50% 0)' }}>
            <div className="decor-rays h-full w-full" />
          </div>
          {/* Brilhos no lago, mais juntos no reflexo do sol. */}
          {seeds.glints.map((glint, index) => {
            const x = clamp(land.lake.glow + glint.x * (land.lake.x1 - land.lake.x0) * 0.22, land.lake.x0, land.lake.x1)
            const [left, top] = at(x, land.lake.y0 + glint.y * (land.lake.y1 - land.lake.y0))
            const height = Math.max(2, Math.round(lakeHeight / 14))
            return (
              <span
                key={index}
                data-glint
                className="decor-glint absolute"
                style={{ left, top, width: glint.width * scale * 2.2, height, '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Poeira dourada flutuando na luz do sol. */}
          {seeds.motes.map((mote, index) => {
            const [left, top] = at(land.sun[0] + mote.x * land.width * 0.28, land.sun[1] + mote.y * land.height * 0.16)
            return (
              <span
                key={index}
                className="decor-mote absolute"
                style={{ left, top, width: mote.size, height: mote.size, '--mx': `${mote.dx}px`, '--my': `${mote.dy}px`, '--mote-time': `${mote.time}s`, animationDelay: `${mote.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Vaga-lumes acendendo perto do chão, no fim de tarde. */}
          {seeds.flies.map((fly, index) => {
            const [left, top] = at(fly.x * land.width, land.ground[0] + fly.y * (land.ground[1] - land.ground[0]))
            return (
              <div
                key={index}
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${fly.dx}px`, '--fy': `${fly.dy}px`, '--drift-time': `${fly.drift}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-warm" style={{ '--pulse': `${fly.pulse}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <Crossers art={BIRD} marker="bird" top={at(0, land.sky[0])[1]} bottom={at(0, land.sky[1])[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
