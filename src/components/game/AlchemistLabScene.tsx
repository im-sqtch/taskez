import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { MAGIC_WISP } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Laboratório do alquimista
// (public/themes/alchemist_lab-*.jpg): a luz da lanterna do meio respira, as
// lanternas, a lamparina e o fogareiro tremeluzem, vapor verde sobe dos
// caldeirões, os frascos das prateleiras brilham, faíscas saem do fogareiro e,
// de vez em quando, uma faísca mágica atravessa a sala. Fica atrás do conteúdo,
// como nos outros temas (TEMAS.md). Com "reduzir movimento", só a luz, parada.

type Point = [number, number]

interface Landscape extends LandscapeSize {
  light: Point
  // Chamas: lanternas, lamparina do chão e fogareiro.
  flames: Array<[number, number, number]>
  lamp: Point | null
  cauldrons: Point[]
  bottles: Point[]
  fire: Point | null
  air: [number, number]
}

// Posições medidas na imagem horizontal, em pixels da imagem.
const WIDE: Landscape = {
  width: 1400,
  height: 788,
  light: [705, 112],
  flames: [[335, 112, 150], [705, 112, 150], [1090, 112, 150], [122, 650, 190], [1315, 665, 170]],
  lamp: [1320, 222],
  cauldrons: [[492, 418], [876, 408]],
  bottles: [[190, 105], [458, 92], [595, 100], [960, 100], [1000, 105], [718, 205], [765, 205], [840, 195], [965, 195], [1070, 195], [275, 280], [358, 282], [668, 280], [790, 275], [990, 280], [1260, 462], [1300, 450], [740, 445]],
  fire: [1315, 660],
  air: [320, 470],
}

// A vertical é um recorte da horizontal (x de 267 a 740), ampliado.
const CROP_X = 267
const CROP_W = 473
const TALL_W = 800
const TALL_H = 1342
function crop([x, y]: Point): Point | null {
  if (x < CROP_X || x > CROP_X + CROP_W) return null
  return [((x - CROP_X) * TALL_W) / CROP_W, (y * TALL_H) / WIDE.height]
}
const visible = (points: Point[]) => points.map(crop).filter((point): point is Point => point !== null)
const factor = TALL_W / CROP_W

const TALL: Landscape = {
  width: TALL_W,
  height: TALL_H,
  light: crop(WIDE.light)!,
  flames: WIDE.flames.flatMap(([x, y, size]) => {
    const point = crop([x, y])
    return point ? [[point[0], point[1], size * factor] as [number, number, number]] : []
  }),
  lamp: null,
  cauldrons: visible(WIDE.cauldrons),
  bottles: visible(WIDE.bottles),
  fire: null,
  air: [WIDE.air[0] * (TALL_H / WIDE.height), WIDE.air[1] * (TALL_H / WIDE.height)],
}

export function AlchemistLabScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    flickers: Array.from({ length: 6 }, () => ({ time: 2.2 + Math.random() * 2.4, delay: -Math.random() * 4 })),
    pulses: Array.from({ length: 18 }, () => ({ time: 3 + Math.random() * 3.5, delay: -Math.random() * 6, color: Math.random() < 0.6 ? 'green' : 'purple' })),
    steam: Array.from({ length: 10 }, (_, index) => ({ cauldron: index % 2, x: (Math.random() - 0.5) * 60, dx: (Math.random() - 0.5) * 40, rise: 90 + Math.random() * 70, size: 22 + Math.random() * 20, time: 4 + Math.random() * 3, delay: -Math.random() * 7 })),
    embers: Array.from({ length: 7 }, () => ({ x: (Math.random() - 0.5) * 50, dx: (Math.random() - 0.5) * 30, rise: 40 + Math.random() * 50, size: 2 + Math.round(Math.random()), time: 2.6 + Math.random() * 2, delay: -Math.random() * 4 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [lightX, lightY] = at(...land.light)
  const lightSize = 420 * scale
  const bottleGlow = 60 * scale
  return (
    <div aria-hidden data-alchemist-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz morna da lanterna do meio. */}
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: lightX - lightSize / 2, top: lightY - lightSize / 2, width: lightSize, height: lightSize }}
      />
      {!still && (
        <>
          {/* Lanternas, lamparina e fogareiro tremeluzindo. */}
          {land.flames.map(([x, y, size], index) => {
            const [left, top] = at(x, y)
            const glow = size * scale
            const seed = seeds.flickers[index % seeds.flickers.length]!
            return (
              <span
                key={index}
                data-lantern-glow
                className="decor-lantern absolute rounded-full"
                style={{ left: left - glow / 2, top: top - glow / 2, width: glow, height: glow, '--flicker': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Lâmpada roxa pendurada. */}
          {land.lamp && (() => {
            const [left, top] = at(...land.lamp)
            const glow = 130 * scale
            return <span data-lamp-glow className="decor-crystal decor-crystal-purple absolute rounded-full" style={{ left: left - glow / 2, top: top - glow / 2, width: glow, height: glow, '--pulse': '5s' } as React.CSSProperties} />
          })()}
          {/* Frascos das prateleiras brilhando. */}
          {land.bottles.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[index % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-bottle-glow
                className={`decor-crystal decor-crystal-${pulse.color} absolute rounded-full`}
                style={{ left: left - bottleGlow / 2, top: top - bottleGlow / 2, width: bottleGlow, height: bottleGlow, '--pulse': `${pulse.time}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Vapor verde subindo dos caldeirões. */}
          {seeds.steam.map((puff, index) => {
            const cauldron = land.cauldrons[puff.cauldron % land.cauldrons.length]
            if (!cauldron) return null
            const [left, top] = at(cauldron[0] + puff.x, cauldron[1])
            const size = puff.size * scale * 2
            return (
              <span
                key={index}
                data-steam
                className="decor-steam absolute"
                style={{ left: left - size / 2, top: top - size / 2, width: size, height: size, '--sx': `${puff.dx * scale}px`, '--sy': `${-puff.rise * scale * 1.6}px`, '--steam-time': `${puff.time}s`, animationDelay: `${puff.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Faíscas subindo do fogareiro. */}
          {land.fire && (() => {
            const [fireX, fireY] = at(...land.fire)
            return seeds.embers.map((ember, index) => (
              <span
                key={index}
                data-ember
                className="decor-ember absolute"
                style={{ left: fireX + ember.x * scale, top: fireY - 30 * scale, width: ember.size, height: ember.size, '--ex': `${ember.dx * scale}px`, '--ey': `${-ember.rise * scale * 1.6}px`, '--ember-time': `${ember.time}s`, animationDelay: `${ember.delay}s` } as React.CSSProperties}
              />
            ))
          })()}
          <Crossers art={MAGIC_WISP} marker="wisp" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} slowest={30} size={1} />
        </>
      )}
    </div>
  )
}
