import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { PixelArtView } from '@/components/game/ItemIcon'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { BIRD, MOON_CLOUD } from '@/lib/themeDecorArt'

// Animações presas à paisagem da Torre do mago
// (public/themes/wizard_tower-*.jpg): uma aura lilás respira no alto da
// torre, as janelas brilham com luz mágica, faíscas lilás sobem em volta da
// torre, as flores cintilam, o rio brilha, nuvenzinhas lilás passam devagar e,
// de vez em quando, um bando de passarinhos atravessa o céu. Fica atrás do
// conteúdo, como nos outros temas (TEMAS.md). Com "reduzir movimento", só a
// aura, parada.

type Point = [number, number]
type Box = [number, number, number, number]

interface Landscape extends LandscapeSize {
  aura: Point
  windows: Point[]
  // Região em volta da torre (faíscas) e campos de flores (x0, x1, y0, y1).
  tower: Box
  flowers: Box[]
  river: Point[]
  sky: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem (a vertical é
// uma imagem à parte).
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  aura: [692, 165],
  windows: [[668, 185], [720, 185], [716, 295], [672, 318], [657, 320], [662, 425], [750, 382], [820, 470], [690, 512]],
  tower: [590, 800, 150, 500],
  flowers: [[30, 600, 620, 760], [880, 1370, 600, 760]],
  river: [[470, 575], [500, 556], [528, 540]],
  sky: [20, 300],
}
const TALL: Landscape = {
  width: 800,
  height: 1066,
  aura: [408, 200],
  windows: [[373, 250], [446, 250], [437, 410], [378, 440], [357, 450], [366, 590], [478, 532], [582, 655], [440, 705]],
  tower: [280, 540, 150, 620],
  flowers: [[0, 330, 870, 1060], [600, 800, 880, 1060]],
  river: [[90, 795], [130, 772], [180, 748]],
  sky: [40, 480],
}

export function WizardTowerScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    pulses: Array.from({ length: 9 }, () => ({ time: 3 + Math.random() * 3, delay: -Math.random() * 6 })),
    sparks: Array.from({ length: 9 }, () => ({ x: Math.random(), y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 30), dy: -(30 + Math.random() * 50), drift: 12 + Math.random() * 10, pulse: 2.4 + Math.random() * 2, delay: -Math.random() * 20 })),
    twinkles: Array.from({ length: 12 }, () => ({ field: Math.random(), x: Math.random(), y: Math.random(), time: 3 + Math.random() * 4, delay: -Math.random() * 6 })),
    river: Array.from({ length: 5 }, () => ({ at: Math.random(), width: 3 + Math.random() * 5, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    clouds: Array.from({ length: 3 }, (_, index) => ({ y: 0.05 + index * 0.32 + Math.random() * 0.1, scale: 3 + (index % 2), time: 150 + Math.random() * 90, delay: -Math.random() * 200 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [auraX, auraY] = at(...land.aura)
  const auraSize = 300 * scale
  const windowGlow = 50 * scale
  const skyTop = at(0, land.sky[0])[1]
  const skyBottom = at(0, land.sky[1])[1]
  return (
    <div aria-hidden data-tower-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Aura mágica no alto da torre. */}
      <div
        className={still ? 'decor-sun-still decor-arcane absolute rounded-full' : 'decor-sun decor-arcane absolute rounded-full'}
        style={{ left: auraX - auraSize / 2, top: auraY - auraSize / 2, width: auraSize, height: auraSize }}
      />
      {!still && (
        <>
          {/* Nuvenzinhas lilás passando devagar. */}
          {seeds.clouds.map((cloud, index) => (
            <div
              key={index}
              data-cloud
              className="decor-cloud decor-cloud-day absolute left-0"
              style={{ top: skyTop + cloud.y * (skyBottom - skyTop), '--cloud-from': '-160px', '--cloud-to': `${host.clientWidth + 40}px`, '--cloud-time': `${cloud.time}s`, animationDelay: `${cloud.delay}s` } as React.CSSProperties}
            >
              <PixelArtView art={MOON_CLOUD} scale={cloud.scale} />
            </div>
          ))}
          {/* Janelas com luz mágica. */}
          {land.windows.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[index % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-window-glow
                className="decor-crystal decor-crystal-purple absolute rounded-full"
                style={{ left: left - windowGlow / 2, top: top - windowGlow / 2, width: windowGlow, height: windowGlow, '--pulse': `${pulse.time}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Faíscas lilás subindo em volta da torre. */}
          {seeds.sparks.map((spark, index) => {
            const [x0, x1, y0, y1] = land.tower
            const [left, top] = at(x0 + spark.x * (x1 - x0), y0 + spark.y * (y1 - y0))
            return (
              <div
                key={index}
                data-spark
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${spark.dx}px`, '--fy': `${spark.dy}px`, '--drift-time': `${spark.drift}s`, animationDelay: `${spark.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-lilac" style={{ '--pulse': `${spark.pulse}s`, animationDelay: `${spark.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          {/* Brilhinhos nos campos de flores. */}
          {seeds.twinkles.map((twinkle, index) => {
            const [x0, x1, y0, y1] = land.flowers[Math.floor(twinkle.field * land.flowers.length)]!
            const [left, top] = at(x0 + twinkle.x * (x1 - x0), y0 + twinkle.y * (y1 - y0))
            return (
              <span
                key={index}
                data-flower-twinkle
                className="decor-twinkle absolute"
                style={{ left, top, width: 6, height: 6, '--twinkle': `${twinkle.time}s`, animationDelay: `${twinkle.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* O rio brilhando lá embaixo. */}
          {seeds.river.map((glint, index) => {
            const segment = Math.min(land.river.length - 2, Math.floor(glint.at * (land.river.length - 1)))
            const t = glint.at * (land.river.length - 1) - segment
            const [xa, ya] = land.river[segment]!
            const [xb, yb] = land.river[segment + 1]!
            const [left, top] = at(xa + (xb - xa) * t, ya + (yb - ya) * t)
            return (
              <span
                key={index}
                data-glint
                className="decor-glint decor-glint-cool absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          <Crossers art={BIRD} marker="bird" top={skyTop} bottom={skyBottom} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
