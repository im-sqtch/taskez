import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { BIRD } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Trem na floresta
// (public/themes/forest_train-*.jpg): a luz do farol respira, os faróis
// tremeluzem, as luzinhas vermelhas dos postes pulsam, a neblina passa devagar
// entre os pinheiros, a poça e o trilho brilham e, de vez em quando, um bando
// de passarinhos atravessa o céu. Fica atrás do conteúdo, como nos outros
// temas (TEMAS.md). Com "reduzir movimento", só a luz do farol, parada.

type Point = [number, number]

interface Landscape extends LandscapeSize {
  headlight: Point
  lights: Point[]
  signals: Point[]
  // Faixas de neblina: altura e largura, em pixels da imagem.
  fog: Array<[number, number]>
  puddle: [number, number, number, number]
  // Trilho da direita, de perto do trem até a borda de baixo.
  rail: [Point, Point]
  air: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem (a vertical é
// uma imagem à parte).
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  headlight: [607, 480],
  lights: [[572, 500], [645, 500]],
  signals: [[135, 190], [160, 190], [195, 190], [220, 190], [440, 240], [468, 240], [600, 228], [633, 228], [415, 293], [440, 293]],
  fog: [[330, 900], [420, 1100], [480, 800]],
  puddle: [650, 760, 712, 745],
  rail: [[660, 560], [1000, 766]],
  air: [30, 200],
}
const TALL: Landscape = {
  width: 800,
  height: 1066,
  headlight: [288, 662],
  lights: [[237, 692], [341, 692]],
  signals: [[55, 330], [70, 330], [95, 330], [275, 316], [300, 316], [325, 316], [20, 410], [45, 410]],
  fog: [[430, 700], [520, 800], [600, 650]],
  puddle: [340, 470, 985, 1030],
  rail: [[340, 770], [700, 1064]],
  air: [40, 260],
}

export function ForestTrainScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    flickers: Array.from({ length: 2 }, () => ({ time: 2.4 + Math.random() * 2, delay: -Math.random() * 4 })),
    signals: Array.from({ length: 10 }, () => ({ time: 2.5 + Math.random() * 3, delay: -Math.random() * 5 })),
    fog: Array.from({ length: 3 }, (_, index) => ({ time: 50 + Math.random() * 30, delay: -Math.random() * 60, from: index % 2 ? 8 : -8 })),
    puddle: Array.from({ length: 6 }, () => ({ x: Math.random(), y: Math.random(), width: 4 + Math.random() * 6, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    rail: Array.from({ length: 8 }, () => ({ t: Math.random(), width: 4 + Math.random() * 8, time: 3 + Math.random() * 3, delay: -Math.random() * 6 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [lightX, lightY] = at(...land.headlight)
  const lightSize = 320 * scale
  const headGlow = 70 * scale
  const signalGlow = 26 * scale
  return (
    <div aria-hidden data-train-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Luz do farol do trem na neblina. */}
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: lightX - lightSize / 2, top: lightY - lightSize / 2, width: lightSize, height: lightSize }}
      />
      {!still && (
        <>
          {/* Neblina passando entre os pinheiros. */}
          {land.fog.map(([y, width], index) => {
            const seed = seeds.fog[index]!
            const [left, top] = at(land.width / 2, y)
            const w = width * scale
            const h = 120 * scale
            return (
              <span
                key={index}
                data-fog
                className="decor-fog absolute"
                style={{ left: left - w / 2, top: top - h / 2, width: w, height: h, '--fog-from': `${seed.from}%`, '--fog-to': `${-seed.from}%`, '--fog-time': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Faróis de baixo tremeluzindo. */}
          {land.lights.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const seed = seeds.flickers[index]!
            return (
              <span
                key={index}
                data-headlight
                className="decor-lantern absolute rounded-full"
                style={{ left: left - headGlow / 2, top: top - headGlow / 2, width: headGlow, height: headGlow, '--flicker': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Luzinhas vermelhas no alto dos postes. */}
          {land.signals.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const seed = seeds.signals[index % seeds.signals.length]!
            return (
              <span
                key={index}
                data-signal
                className="decor-crystal decor-crystal-red absolute rounded-full"
                style={{ left: left - signalGlow / 2, top: top - signalGlow / 2, width: signalGlow, height: signalGlow, '--pulse': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* A poça e o trilho brilhando. */}
          {seeds.puddle.map((glint, index) => {
            const [x0, x1, y0, y1] = land.puddle
            const [left, top] = at(x0 + glint.x * (x1 - x0), y0 + glint.y * (y1 - y0))
            return (
              <span
                key={`p${index}`}
                data-glint
                className="decor-glint decor-glint-cool absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {seeds.rail.map((glint, index) => {
            const [[x0, y0], [x1, y1]] = land.rail
            const [left, top] = at(x0 + (x1 - x0) * glint.t, y0 + (y1 - y0) * glint.t)
            return (
              <span
                key={`r${index}`}
                data-glint
                className="decor-glint absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          <Crossers art={BIRD} marker="bird" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} />
        </>
      )}
    </div>
  )
}
