import { useState } from 'react'
import { createPortal } from 'react-dom'
import { PixelArtView } from '@/components/game/ItemIcon'
import { ShootingStars } from '@/components/game/NightForestScene'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { MOON_CLOUD } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Moonlight (public/themes/moonlight-*.jpg):
// a lua respira, as estrelas piscam, nuvenzinhas lavanda passam devagar,
// vaga-lumes acendem no campo, o gato da varanda solta uns "z" enquanto
// dorme e, de vez em quando, uma estrela cadente cruza o céu. Fica atrás do
// conteúdo, como nos outros temas (TEMAS.md). Com "reduzir movimento", só o
// brilho da lua, parado.

interface Landscape extends LandscapeSize {
  moon: [number, number]
  cat: [number, number]
  // Faixas do céu (estrelas e nuvens) e do campo (vaga-lumes).
  sky: { x0: number; x1: number; y0: number; y1: number }
  field: { x0: number; x1: number; y0: number; y1: number }
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  moon: [438, 155],
  cat: [887, 632],
  sky: { x0: 0, x1: 1376, y0: 15, y1: 380 },
  field: { x0: 160, x1: 790, y0: 640, y1: 740 },
}
const TALL: Landscape = {
  width: 736,
  height: 1318,
  moon: [488, 265],
  cat: [400, 1205],
  sky: { x0: 0, x1: 736, y0: 30, y1: 820 },
  field: { x0: 30, x1: 290, y0: 1110, y1: 1260 },
}

export function MoonlightScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    stars: Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.3 ? 3 : 2, time: 2.5 + Math.random() * 4, delay: -Math.random() * 6 })),
    clouds: Array.from({ length: 3 }, (_, index) => ({ y: 0.08 + index * 0.3 + Math.random() * 0.1, scale: 3 + (index % 2), time: 150 + Math.random() * 90, delay: -Math.random() * 200 })),
    flies: Array.from({ length: 6 }, () => ({ x: Math.random(), y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 30), dy: -(10 + Math.random() * 25), drift: 10 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [moonX, moonY] = at(...land.moon)
  const [catX, catY] = at(...land.cat)
  const moonGlow = 460 * scale
  const inside = (box: Landscape['sky'], x: number, y: number) => at(box.x0 + x * (box.x1 - box.x0), box.y0 + y * (box.y1 - box.y0))
  return (
    <div aria-hidden data-moonlight-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={still ? 'decor-moon decor-sun-still absolute rounded-full' : 'decor-moon decor-sun absolute rounded-full'}
        style={{ left: moonX - moonGlow / 2, top: moonY - moonGlow / 2, width: moonGlow, height: moonGlow }}
      />
      {!still && (
        <>
          {/* Nuvenzinhas lavanda atravessando o céu bem devagar. */}
          {seeds.clouds.map((cloud, index) => (
            <div
              key={index}
              data-cloud
              className="decor-cloud absolute left-0"
              style={{ top: inside(land.sky, 0, cloud.y)[1], '--cloud-from': '-160px', '--cloud-to': `${host.clientWidth + 40}px`, '--cloud-time': `${cloud.time}s`, animationDelay: `${cloud.delay}s` } as React.CSSProperties}
            >
              <PixelArtView art={MOON_CLOUD} scale={cloud.scale} />
            </div>
          ))}
          {/* Estrelas que piscam. */}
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
          {/* Vaga-lumes no campo. */}
          {seeds.flies.map((fly, index) => {
            const [left, top] = inside(land.field, fly.x, fly.y)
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
          {/* O gato dorme e solta uns "z". */}
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              data-zz
              className="decor-zz absolute font-bold"
              style={{ left: catX + 6 * scale, top: catY - 14 * scale, fontSize: Math.max(9, 14 * scale) - index * 2, animationDelay: `${index * 1.4}s` } as React.CSSProperties}
            >
              z
            </span>
          ))}
          <ShootingStars top={inside(land.sky, 0, 0)[1]} bottom={inside(land.sky, 0, 0.5)[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
