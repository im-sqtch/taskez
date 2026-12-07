import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ShootingStars } from '@/components/game/NightForestScene'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'

// Animações presas à paisagem da Vila do reino
// (public/themes/kingdom_village-*.jpg): a luz da rua de pedra respira, os
// lampiões e as janelas tremeluzem, as estrelas cintilam, as pedras da rua
// brilham, vaga-lumes rondam as moitas e, de vez em quando, passa uma estrela
// cadente. Fica atrás do conteúdo, como nos outros temas (TEMAS.md). Com
// "reduzir movimento", só a luz da rua, parada.

type Point = [number, number]
type Box = [number, number, number, number]

interface Landscape extends LandscapeSize {
  street: Point
  // Lampiões grandes e pequenos: x, y e o tamanho do brilho.
  lanterns: Array<[number, number, number]>
  windows: Point[]
  // Pedaços do céu sem o castelo (x0, x1, y0, y1).
  sky: Box[]
  // Rua: centro em cada altura (de cima para baixo) e meia largura.
  path: Array<[number, number, number]>
  ground: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem (a vertical é
// uma imagem à parte, não um recorte).
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  street: [830, 705],
  lanterns: [
    [340, 435, 150], [598, 465, 150], [1133, 520, 150],
    [548, 582, 50], [585, 603, 50], [630, 620, 40], [683, 622, 40], [758, 583, 50], [857, 585, 50], [898, 605, 45], [948, 625, 40], [1007, 628, 40], [1093, 588, 50],
  ],
  windows: [[362, 287], [205, 330], [490, 315], [492, 465], [1228, 355], [1340, 335], [1330, 575], [707, 518], [1040, 518], [632, 540], [953, 515], [606, 563], [950, 570]],
  sky: [[540, 920, 10, 240], [920, 1250, 10, 95], [230, 540, 5, 55]],
  path: [[840, 665, 90], [840, 740, 240]],
  ground: [630, 760],
}
const TALL: Landscape = {
  width: 800,
  height: 1402,
  street: [400, 1300],
  lanterns: [[237, 860, 170], [592, 945, 150], [147, 1055, 60], [214, 1090, 55], [292, 1122, 45], [388, 1128, 45], [523, 1055, 60]],
  windows: [[45, 560], [45, 840], [740, 645], [438, 925], [300, 940], [298, 1025], [252, 1017], [380, 1030], [453, 1018]],
  sky: [[0, 800, 10, 180], [140, 260, 180, 450], [610, 680, 180, 230]],
  path: [[400, 1230, 70], [380, 1340, 160]],
  ground: [1150, 1380],
}

export function KingdomVillageScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    flickers: Array.from({ length: 13 }, () => ({ time: 2.2 + Math.random() * 2.4, delay: -Math.random() * 4 })),
    stars: Array.from({ length: 16 }, () => ({ box: Math.random(), x: Math.random(), y: Math.random(), size: 1 + Math.round(Math.random()), time: 3 + Math.random() * 4, delay: -Math.random() * 6 })),
    glints: Array.from({ length: 12 }, () => ({ row: Math.random(), x: Math.random() * 2 - 1, width: 4 + Math.random() * 8, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    flies: Array.from({ length: 7 }, () => ({ x: 0.05 + Math.random() * 0.9, y: Math.random(), dx: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40), dy: -(10 + Math.random() * 30), drift: 12 + Math.random() * 10, pulse: 2.6 + Math.random() * 2, delay: -Math.random() * 20 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [streetX, streetY] = at(...land.street)
  const streetGlow = 440 * scale
  const windowGlow = 60 * scale
  // Mais estrelas no céu largo do computador.
  const stars = seeds.stars.slice(0, land === WIDE ? 16 : 12)
  return (
    <div aria-hidden data-village-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz morna dos lampiões na rua de pedra. */}
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: streetX - streetGlow / 2, top: streetY - streetGlow / 2, width: streetGlow, height: streetGlow }}
      />
      {!still && (
        <>
          {/* Lampiões e janelas tremeluzindo. */}
          {[...land.lanterns.map(([x, y, size]) => [x, y, size * scale, 'data-lantern-glow'] as const), ...land.windows.map(([x, y]) => [x, y, windowGlow, 'data-window-glow'] as const)].map(([x, y, size, marker], index) => {
            const [left, top] = at(x, y)
            const seed = seeds.flickers[index % seeds.flickers.length]!
            return (
              <span
                key={index}
                {...{ [marker]: '' }}
                className="decor-lantern absolute rounded-full"
                style={{ left: left - size / 2, top: top - size / 2, width: size, height: size, '--flicker': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Estrelas cintilando, fora do castelo. */}
          {stars.map((star, index) => {
            const [x0, x1, y0, y1] = land.sky[Math.floor(star.box * land.sky.length)]!
            const [left, top] = at(x0 + star.x * (x1 - x0), y0 + star.y * (y1 - y0))
            return (
              <span
                key={index}
                data-star
                className="decor-twinkle decor-twinkle-sea absolute"
                style={{ left, top, width: star.size * 3, height: star.size * 3, '--twinkle': `${star.time}s`, animationDelay: `${star.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Pedras da rua brilhando com a luz dos lampiões. */}
          {seeds.glints.map((glint, index) => {
            const [x0, y0, w0] = land.path[0]!
            const [x1, y1, w1] = land.path[1]!
            const t = glint.row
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
          {/* Vaga-lumes nas moitas floridas. */}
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
          <ShootingStars top={at(0, land.sky[0]![2])[1]} bottom={at(0, land.sky[0]![3])[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
