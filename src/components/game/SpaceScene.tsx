import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Crossers } from '@/components/game/Crossers'
import { ShootingStars } from '@/components/game/NightForestScene'
import { useFrame, useHeaderFade, type LandscapeSize } from '@/components/game/scene'
import { useAppBg } from '@/components/game/useAppBg'
import { UFO } from '@/lib/themeDecorArt'

// Animações presas à paisagem do Espaço sideral (public/themes/space-*.jpg):
// as estrelas grandes cintilam, a borda do planeta brilha em violeta, a
// nebulosa respira devagar, estrelinhas piscam e, de vez em quando, passa uma
// estrela cadente ou um disco voador. Fica atrás do conteúdo, como nos outros
// temas (TEMAS.md). Com "reduzir movimento", só o brilho do planeta, parado.

interface Landscape extends LandscapeSize {
  // Planeta: centro e raio da borda.
  planet: { x: number; y: number; r: number }
  // Estrelas grandes da imagem.
  stars: Array<[number, number]>
  // Faixa da nebulosa: de um ponto ao outro, e a largura.
  nebula: { from: [number, number]; to: [number, number]; width: number }
  // Faixa por onde passam os visitantes.
  lane: [number, number]
}

// Posições medidas nas próprias imagens, em pixels da imagem.
const WIDE: Landscape = {
  width: 1376,
  height: 768,
  planet: { x: 1297, y: 85, r: 270 },
  stars: [[948, 150], [283, 200], [645, 333], [930, 333], [1122, 385], [227, 596], [1168, 338], [833, 577], [765, 28], [300, 355]],
  nebula: { from: [180, 640], to: [900, 250], width: 200 },
  lane: [450, 700],
}
const TALL: Landscape = {
  width: 690,
  height: 1495,
  planet: { x: 586, y: 167, r: 524 },
  stars: [[228, 742], [315, 652], [175, 665], [140, 928], [487, 953], [72, 533]],
  nebula: { from: [60, 700], to: [620, 1320], width: 260 },
  lane: [850, 1350],
}

export function SpaceScene({ still }: { still: boolean }) {
  const host = useAppBg()
  useHeaderFade()
  if (!host) return null
  return createPortal(<SceneLayer host={host} still={still} />, host)
}

function SceneLayer({ host, still }: { host: HTMLElement; still: boolean }) {
  const frame = useFrame(host, WIDE, TALL)
  // Sorteados uma vez por visita.
  const [seeds] = useState(() => ({
    sparkles: Array.from({ length: 10 }, () => ({ time: 2.6 + Math.random() * 3, delay: -Math.random() * 5 })),
    stars: Array.from({ length: 20 }, () => ({ x: Math.random(), y: Math.random(), size: Math.random() < 0.3 ? 3 : 2, time: 2.5 + Math.random() * 4, delay: -Math.random() * 6 })),
  }))
  if (!frame) return null
  const { at, scale, land } = frame
  const [planetX, planetY] = at(land.planet.x, land.planet.y)
  const planetR = land.planet.r * scale
  const [nebulaX0, nebulaY0] = at(...land.nebula.from)
  const [nebulaX1, nebulaY1] = at(...land.nebula.to)
  const nebulaLength = Math.hypot(nebulaX1 - nebulaX0, nebulaY1 - nebulaY0)
  const nebulaAngle = (Math.atan2(nebulaY1 - nebulaY0, nebulaX1 - nebulaX0) * 180) / Math.PI
  const sparkle = Math.max(12, 26 * scale)
  return (
    <div aria-hidden data-space-scene className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Brilho violeta na borda do planeta. */}
      <div
        data-planet-rim
        className={still ? 'decor-rim decor-rim-still absolute rounded-full' : 'decor-rim absolute rounded-full'}
        style={{ left: planetX - planetR, top: planetY - planetR, width: planetR * 2, height: planetR * 2 }}
      />
      {!still && (
        <>
          {/* Nebulosa respirando devagar. */}
          <div
            className="decor-milky absolute"
            style={{ left: (nebulaX0 + nebulaX1) / 2 - nebulaLength / 2, top: (nebulaY0 + nebulaY1) / 2 - (land.nebula.width * scale) / 2, width: nebulaLength, height: land.nebula.width * scale, transform: `rotate(${nebulaAngle}deg)` }}
          />
          {/* As estrelas grandes da imagem cintilam. */}
          {land.stars.map(([x, y], index) => {
            const [left, top] = at(x, y)
            const seed = seeds.sparkles[index % seeds.sparkles.length]!
            return (
              <span
                key={index}
                data-sparkle
                className="decor-twinkle decor-twinkle-neon absolute"
                style={{ left: left - sparkle / 2, top: top - sparkle / 2, width: sparkle, height: sparkle, '--twinkle': `${seed.time}s`, animationDelay: `${seed.delay}s` } as React.CSSProperties}
              />
            )
          })}
          {/* Estrelinhas piscando pelo céu. */}
          {seeds.stars.map((star, index) => {
            const [left, top] = at(star.x * land.width, star.y * land.height)
            return (
              <span
                key={index}
                data-star
                className="decor-twinkle absolute"
                style={{ left, top, width: star.size * 3, height: star.size * 3, '--twinkle': `${star.time}s`, animationDelay: `${star.delay}s` } as React.CSSProperties}
              />
            )
          })}
          <ShootingStars top={at(0, land.lane[0])[1] - 200 * scale} bottom={at(0, land.lane[1])[1]} width={host.clientWidth} />
          <Crossers art={UFO} marker="ufo" top={at(0, land.lane[0])[1]} bottom={at(0, land.lane[1])[1]} width={host.clientWidth} slowest={30} size={1} />
        </>
      )}
    </div>
  )
}
