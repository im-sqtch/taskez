import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { BUTTERFLY } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Sonhos (public/themes/dreams-*.jpg): a luz no
// fim do caminho respira, as borboletas de luz e os cogumelos brilham, o
// caminho dourado cintila, pontinhos de luz azul sobem devagar e, de vez em
// quando, uma borboleta atravessa a tela. Fica atrás do conteúdo, como nos
// outros temas (TEMAS.md). Com "reduzir movimento", só a luz do caminho, parada.

interface Landscape extends LandscapeSize {
  light: [number, number]
  butterflies: Array<[number, number]>
  mushrooms: Array<[number, number, 'blue' | 'purple']>
  // Caminho: centro em cada altura (de cima para baixo) e meia largura.
  path: Array<[number, number, number]>
  // Faixa do chão (luzinhas subindo) e do ar (borboleta que passa).
  ground: [number, number]
  air: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1400,
  height: 788,
  light: [715, 510],
  butterflies: [[258, 148], [507, 167], [1185, 98], [1040, 158], [922, 273], [818, 292], [669, 352], [871, 352], [1118, 353], [395, 423]],
  mushrooms: [[55, 568, 'blue'], [155, 625, 'blue'], [315, 470, 'blue'], [1035, 645, 'blue'], [1100, 665, 'blue'], [1290, 670, 'blue'], [1340, 515, 'blue'], [55, 685, 'purple'], [195, 685, 'purple'], [1170, 725, 'purple']],
  path: [[705, 590, 40], [720, 650, 70], [700, 720, 90]],
  ground: [480, 760],
  air: [80, 420],
}
const TALL: Landscape = {
  width: 800,
  height: 1401,
  light: [420, 860],
  butterflies: [[720, 265], [620, 290], [573, 393], [303, 393], [475, 505], [400, 598], [500, 590]],
  mushrooms: [[40, 1065, 'blue'], [160, 1125, 'blue'], [225, 820, 'blue'], [740, 925, 'blue'], [600, 1018, 'blue'], [700, 1135, 'blue'], [770, 1240, 'blue'], [90, 1115, 'purple'], [165, 1170, 'purple'], [660, 1280, 'purple']],
  path: [[420, 1000, 80], [410, 1120, 120], [390, 1240, 140]],
  ground: [700, 1350],
  air: [200, 650],
}

export function DreamsScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    pulses: Array.from({ length: 10 }, () => ({ time: 3 + Math.random() * 3, delay: -Math.random() * 6 })),
    glints: Array.from({ length: 14 }, () => ({ row: Math.random(), x: Math.random() * 2 - 1, width: 4 + Math.random() * 8, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    lights: Array.from({ length: 8 }, () => ({ x: 0.05 + Math.random() * 0.9, y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 30), dy: -(30 + Math.random() * 50), drift: 14 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [lightX, lightY] = at(...land.light)
  const lightSize = 460 * scale
  const butterflyGlow = 70 * scale
  const mushroomGlow = 110 * scale
  return (
    <div aria-hidden data-dreams-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz no fim do caminho. */}
      <div
        className={still ? 'decor-sun-still decor-moon absolute rounded-full' : 'decor-sun decor-moon absolute rounded-full'}
        style={{ left: lightX - lightSize / 2, top: lightY - lightSize / 2, width: lightSize, height: lightSize }}
      />
      {!still && (
        <>
          {/* As borboletas de luz da imagem brilham. */}
          {land.butterflies.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[index % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-butterfly-glow
                className="decor-crystal decor-crystal-moth absolute rounded-full"
                style={{ left: left - butterflyGlow / 2, top: top - butterflyGlow / 2, width: butterflyGlow, height: butterflyGlow, '--pulse': `${pulse.time}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Cogumelos luminosos pulsando. */}
          {land.mushrooms.map(([x, y, color], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[(index + 3) % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-mushroom-glow
                className={`decor-crystal decor-crystal-${color} absolute rounded-full`}
                style={{ left: left - mushroomGlow / 2, top: top - mushroomGlow / 2, width: mushroomGlow, height: mushroomGlow, '--pulse': `${pulse.time * 1.3}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* O caminho dourado cintilando. */}
          {seeds.glints.map((glint, index) => {
            const segment = Math.min(land.path.length - 2, Math.floor(glint.row * (land.path.length - 1)))
            const t = glint.row * (land.path.length - 1) - segment
            const [x0, y0, w0] = land.path[segment]!
            const [x1, y1, w1] = land.path[segment + 1]!
            const [left, top] = at(x0 + (x1 - x0) * t + glint.x * (w0 + (w1 - w0) * t), y0 + (y1 - y0) * t)
            return (
              <span
                key={index}
                data-glint
                className="decor-glint absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Pontinhos de luz azul subindo devagar. */}
          {seeds.lights.map((light, index) => {
            const [left, top] = at(light.x * land.width, land.ground[0] + light.y * (land.ground[1] - land.ground[0]))
            return (
              <div
                key={index}
                data-dream-light
                className="decor-firefly-path absolute"
                style={{ left, top, '--fx': `${light.dx}px`, '--fy': `${light.dy}px`, '--drift-time': `${light.drift}s`, animationDelay: `${light.delay}s` } as React.CSSProperties}
              >
                <span className="decor-firefly decor-firefly-sea" style={{ '--pulse': `${light.pulse}s`, animationDelay: `${light.delay}s` } as React.CSSProperties} />
              </div>
            )
          })}
          <Crossers art={BUTTERFLY} marker="butterfly" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} slowest={36} size={1} />
        </>
      )}
    </div>
  )
}
