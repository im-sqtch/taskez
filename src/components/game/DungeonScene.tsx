import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { clamp, gaussian, useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { BAT } from '@/lib/themeDecorArt'

// Animações presas à paisagem das ruínas da Masmorra
// (public/themes/dungeon-*.jpg): a luz que entra pelo buraco do teto
// respira, poeira dourada desce devagar no feixe, os cristais e a runa da
// fonte pulsam, a água da fonte cintila e, de vez em quando, morcegos
// atravessam o salão. Atrás do conteúdo, como nas Florestas (TEMAS.md).
// Com "reduzir movimento", só a luz do teto, parada.

interface Landscape extends LandscapeSize {
  hole: [number, number]
  // Feixe de luz: do buraco até o chão, com a largura em cima e embaixo.
  beam: { top: number; bottom: number; x: number; width: number }
  water: { x0: number; x1: number; y0: number; y1: number }
  rune: [number, number]
  crystals: Array<[number, number, 'blue' | 'purple']>
  air: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  hole: [700, 50],
  beam: { top: 60, bottom: 600, x: 692, width: 120 },
  water: { x0: 630, x1: 745, y0: 588, y1: 602 },
  rune: [688, 637],
  crystals: [[75, 620, 'blue'], [180, 600, 'blue'], [355, 568, 'purple'], [475, 560, 'blue'], [580, 570, 'blue'], [895, 560, 'blue'], [1020, 565, 'purple'], [1190, 615, 'blue']],
  air: [120, 520],
}
const TALL: Landscape = {
  width: 682,
  height: 1023,
  hole: [330, 70],
  beam: { top: 90, bottom: 790, x: 330, width: 110 },
  water: { x0: 265, x1: 415, y0: 782, y1: 798 },
  rune: [343, 848],
  crystals: [[60, 742, 'blue'], [195, 745, 'blue'], [612, 742, 'blue'], [190, 640, 'blue'], [470, 622, 'blue'], [610, 690, 'purple']],
  air: [150, 700],
}

export function DungeonScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    motes: Array.from({ length: 18 }, () => ({ x: gaussian() * 0.5, y: Math.random(), size: Math.random() < 0.3 ? 3 : 2, dx: gaussian() * 20, dy: 30 + Math.random() * 50, time: 9 + Math.random() * 8, delay: -Math.random() * 17 })),
    glints: Array.from({ length: 8 }, () => ({ x: Math.random(), y: Math.random(), width: 4 + Math.random() * 8, time: 2.4 + Math.random() * 2.4, delay: -Math.random() * 5 })),
    pulses: Array.from({ length: 8 }, () => ({ time: 3 + Math.random() * 3, delay: -Math.random() * 6 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [holeX, holeY] = at(...land.hole)
  const holeGlow = 420 * scale
  const [beamX, beamTop] = at(land.beam.x, land.beam.top)
  const beamBottom = at(0, land.beam.bottom)[1]
  const beamWidth = land.beam.width * scale
  const [runeX, runeY] = at(...land.rune)
  const crystalGlow = 90 * scale
  return (
    <div aria-hidden data-dungeon-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={still ? 'decor-sun-still absolute rounded-full' : 'decor-sun absolute rounded-full'}
        style={{ left: holeX - holeGlow / 2, top: holeY - holeGlow / 2, width: holeGlow, height: holeGlow }}
      />
      {!still && (
        <>
          {/* Feixe de luz do teto até o chão, respirando. */}
          <div className="decor-beam absolute" style={{ left: beamX - beamWidth / 2, top: beamTop, width: beamWidth, height: beamBottom - beamTop }} />
          {/* Poeira dourada descendo devagar dentro do feixe. */}
          {seeds.motes.map((mote, index) => {
            const x = land.beam.x + mote.x * land.beam.width
            const y = land.beam.top + 40 + mote.y * (land.beam.bottom - land.beam.top - 120)
            const [left, top] = at(x, y)
            return (
              <span
                key={index}
                data-mote
                className="decor-mote absolute"
                style={{ left, top, width: mote.size, height: mote.size, '--mx': `${mote.dx}px`, '--my': `${mote.dy}px`, '--mote-time': `${mote.time}s`, animationDelay: `${mote.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Água da fonte cintilando. */}
          {seeds.glints.map((glint, index) => {
            const x = clamp(land.water.x0 + glint.x * (land.water.x1 - land.water.x0), land.water.x0, land.water.x1)
            const [left, top] = at(x, land.water.y0 + glint.y * (land.water.y1 - land.water.y0))
            return (
              <span
                key={index}
                data-glint
                className="decor-glint absolute"
                style={{ left, top, width: glint.width * scale * 2, height: Math.max(2, Math.round(scale * 2)), '--glint-time': `${glint.time}s`, animationDelay: `${glint.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Cristais e a runa da fonte pulsando. */}
          {land.crystals.map(([x, y, color], index) => {
            const [left, top] = at(x, y)
            const pulse = seeds.pulses[index % seeds.pulses.length]!
            return (
              <span
                key={index}
                data-crystal
                className={`decor-crystal decor-crystal-${color} absolute rounded-full`}
                style={{ left: left - crystalGlow / 2, top: top - crystalGlow / 2, width: crystalGlow, height: crystalGlow, '--pulse': `${pulse.time}s`, animationDelay: `${pulse.delay}s` } as React.CSSProperties}
              />
            )
          })}
          <span
            className="decor-crystal decor-crystal-blue absolute rounded-full"
            style={{ left: runeX - crystalGlow * 0.4, top: runeY - crystalGlow * 0.4, width: crystalGlow * 0.8, height: crystalGlow * 0.8, '--pulse': '4.5s' } as React.CSSProperties}
          />
          <Crossers art={BAT} marker="bat" top={at(0, land.air[0])[1]} bottom={at(0, land.air[1])[1]} width={host.clientWidth} slowest={20} />
        </>
      )}
    </div>
  )
}
