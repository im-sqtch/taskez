import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { MOTH } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Jardim lo-fi (public/themes/lofi_garden-*.jpg):
// a luz da janela respira, as lanternas e as luzinhas do varal tremeluzem como
// chama, a água das fontes cintila, vaga-lumes acendem no jardim e, de vez em
// quando, passa uma mariposa. Fica atrás do conteúdo, como nos outros temas
// (TEMAS.md). Com "reduzir movimento", só a luz da janela, parada.

interface Landscape extends LandscapeSize {
  window: [number, number]
  lanterns: Array<[number, number]>
  bulbs: Array<[number, number]>
  // Superfícies de água (fontes e laguinho).
  water: Array<{ x0: number; x1: number; y0: number; y1: number }>
  ground: [number, number]
  air: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem. A vertical é
// um recorte da horizontal (x de 600 a 1058), ampliado.
const WIDE: Landscape = {
  width: 1365,
  height: 768,
  window: [840, 265],
  lanterns: [[150, 215], [285, 265], [550, 315], [703, 235], [965, 228], [1060, 265]],
  bulbs: [[622, 160], [697, 128], [777, 95], [883, 95], [967, 130], [1043, 165]],
  water: [
    { x0: 165, x1: 330, y0: 518, y1: 540 },
    { x0: 270, x1: 470, y0: 595, y1: 640 },
    { x0: 875, x1: 985, y0: 716, y1: 734 },
  ],
  ground: [480, 740],
  air: [60, 330],
}
const TALL: Landscape = {
  width: 800,
  height: 1341,
  window: [419, 463],
  lanterns: [[180, 410], [637, 398]],
  bulbs: [[38, 279], [169, 224], [309, 166], [494, 166], [641, 227], [774, 288]],
  water: [{ x0: 480, x1: 675, y0: 1250, y1: 1282 }],
  ground: [880, 1300],
  air: [120, 600],
}

export function LofiGardenScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    flickers: Array.from({ length: 12 }, () => ({ time: 2.2 + Math.random() * 2.4, delay: -Math.random() * 4 })),
    glints: Array.from({ length: 12 }, () => ({ pool: Math.random(), x: Math.random(), y: Math.random(), width: 4 + Math.random() * 8, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    flies: Array.from({ length: 7 }, () => ({ x: 0.05 + Math.random() * 0.9, y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40), dy: -(10 + Math.random() * 30), drift: 12 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [windowX, windowY] = at(...land.window)
  const windowGlow = 380 * scale
  const lanternGlow = 120 * scale
  const bulbGlow = 60 * scale
  return (
    <div aria-hidden data-lofi-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz morna da janela. */}
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: windowX - windowGlow / 2, top: windowY - windowGlow / 2, width: windowGlow, height: windowGlow }}
      />
      {!still && (
        <>
          {/* Lanternas e luzinhas do varal tremeluzindo. */}
          {[...land.lanterns.map((point) => [point, lanternGlow] as const), ...land.bulbs.map((point) => [point, bulbGlow] as const)].map(([[x, y], size], index) => {
            const [left, top] = at(x, y)
            const seed = seeds.flickers[index % seeds.flickers.length]!
            return (
              <span
                key={index}
                data-lantern-glow
                className="decor-lantern absolute rounded-full"
                style={{ left: left - size / 2, top: top - size / 2, width: size, height: size, '--flicker': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Água das fontes cintilando. */}
          {seeds.glints.map((glint, index) => {
            const pool = land.water[Math.floor(glint.pool * land.water.length)]!
            const [left, top] = at(pool.x0 + glint.x * (pool.x1 - pool.x0), pool.y0 + glint.y * (pool.y1 - pool.y0))
            return (
              <span
                key={index}
                data-glint
                className="decor-glint decor-glint-cool absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Vaga-lumes no jardim. */}
          {seeds.flies.map((fly, index) => {
            const [left, top] = at(fly.x * land.width, land.ground[0] + fly.y * (land.ground[1] - land.ground[0]))
            return (
              <div
                key={index}
                data-firefly
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${fly.dx}px`, '--fy': `${fly.dy}px`, '--drift-time': `${fly.drift}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-warm" style={{ '--pulse': `${fly.pulse}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <Crossers art={MOTH} marker="moth" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} slowest={36} size={1} />
        </>
      )}
    </div>
  )
}
