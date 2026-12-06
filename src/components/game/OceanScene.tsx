import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ShootingStars } from '@/components/game/NightForestScene'
import { clamp, gaussian, useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'

// Animações presas à paisagem da praia à noite do Oceano
// (public/themes/ocean-*.jpg): a lua respira, o reflexo dela cintila no mar,
// a espuma das ondas pulsa em ciano, a areia e as estrelas piscam, brilhos
// ciano rondam a mata e, de vez em quando, uma estrela cadente cruza o céu.
// Fica atrás do conteúdo, como nos outros temas (TEMAS.md). Com "reduzir
// movimento", só o brilho da lua, parado.

interface Landscape extends LandscapeSize {
  moon: [number, number]
  // Coluna do reflexo da lua no mar.
  reflection: { x: number; spread: number; y0: number; y1: number }
  // Linha da espuma, da beira da mata até embaixo.
  foam: Array<[number, number]>
  // Faixas da areia, do céu e da mata.
  sand: { x0: number; x1: number; y0: number; y1: number }
  sky: { x0: number; x1: number; y0: number; y1: number }
  jungle: { x0: number; x1: number; y0: number; y1: number }
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  moon: [975, 93],
  reflection: { x: 985, spread: 60, y0: 310, y1: 500 },
  foam: [[460, 370], [520, 420], [600, 470], [640, 530], [650, 600], [700, 660], [750, 710], [820, 760]],
  sand: { x0: 20, x1: 480, y0: 440, y1: 760 },
  sky: { x0: 650, x1: 1376, y0: 10, y1: 200 },
  jungle: { x0: 20, x1: 420, y0: 120, y1: 330 },
}
const TALL: Landscape = {
  width: 736,
  height: 1308,
  moon: [565, 35],
  reflection: { x: 600, spread: 35, y0: 530, y1: 740 },
  foam: [[140, 590], [210, 680], [300, 740], [400, 800], [410, 880], [470, 980], [560, 1100], [640, 1250]],
  sand: { x0: 10, x1: 380, y0: 640, y1: 1290 },
  sky: { x0: 330, x1: 736, y0: 70, y1: 300 },
  jungle: { x0: 20, x1: 300, y0: 300, y1: 480 },
}

export function OceanScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

// Ponto ao longo da linha da espuma (t de 0 a 1).
function along(points: Array<[number, number]>, t: number): [number, number] {
  const position = clamp(t, 0, 0.999) * (points.length - 1)
  const index = Math.floor(position)
  const [x0, y0] = points[index]!
  const [x1, y1] = points[index + 1]!
  const k = position - index
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    glints: Array.from({ length: 14 }, () => ({ x: gaussian() * 0.5, y: Math.random(), width: 3 + Math.random() * 6, time: 2.2 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    foam: Array.from({ length: 12 }, (_, index) => ({ t: (index + Math.random()) / 12, time: 3 + Math.random() * 3, delay: -Math.random() * 6 })),
    sparkles: Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), time: 2.5 + Math.random() * 4, delay: -Math.random() * 6 })),
    stars: Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.3 ? 3 : 2, time: 2.5 + Math.random() * 4, delay: -Math.random() * 6 })),
    glows: Array.from({ length: 6 }, () => ({ x: Math.random(), y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 25), dy: -(8 + Math.random() * 20), drift: 10 + Math.random() * 10, pulse: 2.4 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [moonX, moonY] = at(...land.moon)
  const moonGlow = 420 * scale
  const foamGlow = 70 * scale
  const inside = (box: Landscape['sand'], x: number, y: number) => at(box.x0 + x * (box.x1 - box.x0), box.y0 + y * (box.y1 - box.y0))
  return (
    <div aria-hidden data-ocean-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={still ? 'decor-moon decor-sun-still absolute rounded-full' : 'decor-moon decor-sun absolute rounded-full'}
        style={{ left: moonX - moonGlow / 2, top: moonY - moonGlow / 2, width: moonGlow, height: moonGlow }}
      />
      {!still && (
        <>
          {/* Reflexo da lua cintilando no mar. */}
          {seeds.glints.map((glint, index) => {
            const x = land.reflection.x + glint.x * land.reflection.spread * (0.4 + glint.y)
            const [left, top] = at(x, land.reflection.y0 + glint.y * (land.reflection.y1 - land.reflection.y0))
            return (
              <span
                key={index}
                data-glint
                className="decor-glint decor-glint-cool absolute"
                style={{ left, top, width: glint.width * scale * 1.6, height: 2, '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Espuma das ondas pulsando em ciano. */}
          {seeds.foam.map((foam, index) => {
            const [left, top] = at(...along(land.foam, foam.t))
            return (
              <span
                key={index}
                data-foam
                className="decor-crystal decor-crystal-blue absolute rounded-full"
                style={{ left: left - foamGlow / 2, top: top - foamGlow / 2, width: foamGlow, height: foamGlow, '--pulse': `${foam.time}s`, animationDelay: `${foam.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Brilhinhos na areia e estrelas no céu. */}
          {seeds.sparkles.map((sparkle, index) => {
            const [left, top] = inside(land.sand, sparkle.x, sparkle.y)
            return (
              <span
                key={index}
                data-sparkle
                className="decor-twinkle decor-twinkle-sea absolute"
                style={{ left, top, width: 6, height: 6, '--twinkle': `${sparkle.time}s`, animationDelay: `${sparkle.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {seeds.stars.map((star, index) => {
            const [left, top] = inside(land.sky, star.x, star.y)
            return (
              <span
                key={index}
                data-star
                className="decor-twinkle absolute"
                style={{ left, top, width: star.size * 3, height: star.size * 3, '--twinkle': `${star.time}s`, animationDelay: `${star.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Brilhos ciano rondando a mata. */}
          {seeds.glows.map((glow, index) => {
            const [left, top] = inside(land.jungle, glow.x, glow.y)
            return (
              <div
                key={index}
                data-sea-glow
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${glow.dx}px`, '--fy': `${glow.dy}px`, '--drift-time': `${glow.drift}s`, animationDelay: `${glow.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-sea" style={{ '--pulse': `${glow.pulse}s`, animationDelay: `${glow.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <ShootingStars top={at(0, land.sky.y0)[1]} bottom={at(0, land.sky.y1)[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
