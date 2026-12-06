import { useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { PixelArtView } from '@/components/game/ItemIcon'
import {
  artDataUri,
  leafArt,
  MUSHROOM_LILAC,
  MUSHROOM_SMALL_LILAC,
  MUSHROOM_SMALL_TEAL,
  MUSHROOM_TEAL,
  NIGHT_FERN,
  NIGHT_LEAF,
  NIGHT_SPROUT,
  NIGHT_VINE,
  OWL,
  OWL_BLINK,
  BUTTERFLIES,
  LAVENDER,
  MUSHROOMS_RED,
  PLANT_FERN,
  PLANT_SPROUT,
  vineArt,
} from '@/lib/themeDecorArt'
import type { PixelArt } from '@/lib/gameItemArt'
import { cn } from '@/lib/utils'
import { useGameStore } from '@/store/gameStore'
import { useThemeStore } from '@/store/themeStore'

// Decoração animada do tema game, por paleta. Floresta (padrão): plantas
// saindo de trás da sidebar (desktop) ou da barra inferior (celular),
// trepadeiras penduradas nas bordas, folhas pousadas em alguns cards (CSS,
// data-theme-decor) e folhas caindo de vez em quando. Floresta à noite:
// folhagem escura, cogumelos que brilham, uma corujinha que pisca e
// vaga-lumes. Tudo sem cliques (pointer-events-none) e, com "reduzir
// movimento", parado, sem folhas caindo nem vaga-lumes.

export function ThemeDecor() {
  const theme = useThemeStore((s) => s.theme)
  const palette = useGameStore((s) => (s.profile?.enabled && s.profile.themeEffects ? s.profile.palette : null))
  if (theme !== 'game') return null
  if (palette === 'forest') return <ForestDecor />
  if (palette === 'night_forest') return <NightForestDecor />
  return null
}

// Desenhos pousados nos cards, nas linhas de tarefa e no pé da sidebar (ver
// index.css): liga data-theme-decor e as imagens --decor-leaf-1 a 5.
function useLandings(name: string, arts: PixelArt[]) {
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme-decor', name)
    arts.forEach((art, index) => root.style.setProperty(`--decor-leaf-${index + 1}`, artDataUri(art)))
    return () => {
      root.removeAttribute('data-theme-decor')
      for (let index = 1; index <= arts.length; index++) root.style.removeProperty(`--decor-leaf-${index}`)
    }
  }, [name, arts])
}

const VINE_LEFT = vineArt(46, 1)
const VINE_RIGHT = vineArt(34, 4)
const VINE_MOBILE = vineArt(26, 2)
const FOREST_LANDINGS = [2, 3, 4, 0, 1].map(leafArt)

function ForestDecor() {
  const reduceMotion = useReducedMotion()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()

  // Folhas pousadas nos cards e na sidebar (ver index.css).
  useLandings('forest', FOREST_LANDINGS)

  const sway = reduceMotion ? undefined : 'decor-vine'
  const plant = reduceMotion ? undefined : 'decor-plant'
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Desktop: samambaia, lavanda e cogumelos atrás da sidebar; trepadeiras nas duas bordas. */}
      {sidebarRight !== null && (
        <div className="hidden lg:block">
          {/* Estreitas, para não cobrir o conteúdo: quase tudo na margem. */}
          <div className="fixed bottom-0 z-10 flex items-end" style={{ left: sidebarRight - 22 }}>
            <PixelArtView art={PLANT_FERN} scale={2} className={plant} />
            <PixelArtView art={LAVENDER} scale={2} className={cn(plant, '-ml-6')} />
          </div>
          {/* Cogumelos no pé da sidebar, ao lado do montinho de folhas. */}
          <div className="fixed bottom-1.5 z-30" style={{ left: sidebarRight - 98 }}>
            <PixelArtView art={MUSHROOMS_RED} scale={2} />
          </div>
          <div className="fixed top-0 z-10" style={{ left: sidebarRight - 16 }}>
            <PixelArtView art={VINE_LEFT} scale={3} className={sway} />
          </div>
          <div className="fixed right-1 top-0 z-10">
            <PixelArtView art={VINE_RIGHT} scale={3} className={sway} />
          </div>
        </div>
      )}
      {/* Celular: samambaia saindo de trás da barra; cogumelos e lavanda sentados nela; trepadeira no canto. */}
      <div className="lg:hidden">
        <div className="fixed -left-2 z-30" style={{ bottom: tabBarHeight - 6 }}>
          <PixelArtView art={PLANT_FERN} scale={2} className={plant} />
        </div>
        <div className="fixed left-11 z-30 flex items-end gap-1" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOMS_RED} scale={2} />
          <PixelArtView art={PLANT_SPROUT} scale={2} className={plant} />
        </div>
        <div className="fixed right-0 z-30" style={{ bottom: tabBarHeight - 6 }}>
          <PixelArtView art={LAVENDER} scale={2} className={plant} />
        </div>
        <div className="fixed right-0 z-10" style={{ top: 'env(safe-area-inset-top)' }}>
          <PixelArtView art={VINE_MOBILE} scale={2} className={sway} />
        </div>
      </div>
      {!reduceMotion && <FallingLeaves />}
      {!reduceMotion && <Butterflies />}
    </div>
  )
}

// Uma borboleta atravessa a tela de vez em quando (a cada 25 a 50 s), batendo
// as asas e subindo e descendo. Com a aba escondida, não sai nenhuma.
function Butterflies() {
  const [flight, setFlight] = useState<{ id: number; y: number; fromLeft: boolean; kind: number; duration: number } | null>(null)
  useEffect(() => {
    let timer = 0
    let next = 1
    const spawn = () => {
      if (!document.hidden) setFlight({ id: next++, y: 18 + Math.random() * 50, fromLeft: Math.random() < 0.5, kind: Math.floor(Math.random() * BUTTERFLIES.length), duration: 16 + Math.random() * 8 })
      timer = window.setTimeout(spawn, 25000 + Math.random() * 25000)
    }
    timer = window.setTimeout(spawn, 6000)
    return () => window.clearTimeout(timer)
  }, [])
  if (!flight) return null
  return (
    <div
      key={flight.id}
      data-butterfly
      className="decor-butterfly fixed left-0 z-30"
      style={{ top: `${flight.y}vh`, '--fly': `${flight.duration}s`, '--from': flight.fromLeft ? '-40px' : '100vw', '--to': flight.fromLeft ? '100vw' : '-40px' } as React.CSSProperties}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setFlight(null)
      }}
    >
      <div className="decor-butterfly-bob" style={{ transform: flight.fromLeft ? undefined : 'scaleX(-1)' }}>
        <PixelArtView art={BUTTERFLIES[flight.kind]!} scale={3} animate />
      </div>
    </div>
  )
}

const NIGHT_VINE_LEFT = vineArt(46, 1, NIGHT_VINE)
const NIGHT_VINE_RIGHT = vineArt(34, 4, NIGHT_VINE)
const NIGHT_VINE_MOBILE = vineArt(26, 2, NIGHT_VINE)
// Cards: cogumelo verde-água e lilás; linhas de tarefa: folha escura;
// pé da sidebar: cogumelos e folha.
const NIGHT_LANDINGS = [MUSHROOM_SMALL_TEAL, NIGHT_LEAF, NIGHT_LEAF, MUSHROOM_SMALL_LILAC, MUSHROOM_SMALL_LILAC]

function NightForestDecor() {
  const reduceMotion = useReducedMotion()
  const sidebarRight = useSidebarRight()
  const tabBarHeight = useTabBarHeight()
  useLandings('night_forest', NIGHT_LANDINGS)

  const sway = reduceMotion ? undefined : 'decor-vine'
  const plant = reduceMotion ? undefined : 'decor-plant'
  const glow = reduceMotion ? 'decor-glow-still' : 'decor-glow'
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Desktop: folhagem e cogumelos atrás da sidebar, coruja num galho e trepadeiras. */}
      {sidebarRight !== null && (
        <div className="hidden lg:block">
          <div className="fixed bottom-0 z-10 flex items-end gap-1" style={{ left: sidebarRight - 6 }}>
            <PixelArtView art={NIGHT_FERN} scale={4} className={plant} />
            <PixelArtView art={MUSHROOM_TEAL} scale={3} className={`${glow} decor-glow-teal`} />
            <PixelArtView art={MUSHROOM_SMALL_LILAC} scale={3} className={`${glow} decor-glow-lilac`} />
          </div>
          <div className="fixed z-10" style={{ left: sidebarRight - 4, top: '44%' }}>
            <Owl scale={3} still={Boolean(reduceMotion)} />
          </div>
          <div className="fixed top-0 z-10" style={{ left: sidebarRight - 13 }}>
            <PixelArtView art={NIGHT_VINE_LEFT} scale={3} className={sway} />
          </div>
          <div className="fixed right-1 top-0 z-10">
            <PixelArtView art={NIGHT_VINE_RIGHT} scale={3} className={sway} />
          </div>
        </div>
      )}
      {/* Celular: folhagem, cogumelos e a coruja atrás da barra inferior; trepadeira no canto. */}
      <div className="lg:hidden">
        <div className="fixed left-1 z-30" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 54px)' }}>
          <PixelArtView art={NIGHT_FERN} scale={3} className={plant} />
        </div>
        {/* Cogumelos e coruja ficam sentados em cima da barra (são baixinhos). */}
        <div className="fixed left-10 z-30 flex items-end gap-0.5" style={{ bottom: tabBarHeight - 1 }}>
          <PixelArtView art={MUSHROOM_SMALL_TEAL} scale={3} className={`${glow} decor-glow-teal`} />
          <PixelArtView art={NIGHT_SPROUT} scale={2} className={plant} />
        </div>
        <div className="fixed right-1 z-30 flex items-end gap-1" style={{ bottom: tabBarHeight - 1 }}>
          <Owl scale={2} still={Boolean(reduceMotion)} />
          <PixelArtView art={MUSHROOM_LILAC} scale={3} className={`${glow} decor-glow-lilac`} />
        </div>
        <div className="fixed right-0 z-10" style={{ top: 'env(safe-area-inset-top)' }}>
          <PixelArtView art={NIGHT_VINE_MOBILE} scale={2} className={sway} />
        </div>
      </div>
      {!reduceMotion && <Fireflies />}
    </div>
  )
}

// Coruja num galho que pisca de vez em quando (os olhos fechados por cima).
function Owl({ scale, still }: { scale: number; still: boolean }) {
  return (
    <div data-decor-owl className="relative">
      <PixelArtView art={OWL} scale={scale} />
      {!still && <PixelArtView art={OWL_BLINK} scale={scale} className="decor-blink absolute inset-0" />}
    </div>
  )
}

interface Firefly {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  drift: number
  pulse: number
  delay: number
}

// Vaga-lumes que vagam devagar e acendem e apagam, sempre os mesmos durante
// a visita (6 no computador, 4 no celular).
function Fireflies() {
  const [flies] = useState<Firefly[]>(() =>
    Array.from({ length: window.innerWidth >= 1024 ? 6 : 4 }, (_, id) => ({
      id,
      x: 8 + Math.random() * 84,
      y: 30 + Math.random() * 55,
      dx: (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 60),
      dy: -(20 + Math.random() * 50),
      drift: 14 + Math.random() * 12,
      pulse: 2.6 + Math.random() * 2,
      delay: -Math.random() * 20,
    })),
  )
  return (
    <>
      {flies.map((fly) => (
        <div
          key={fly.id}
          data-firefly
          className="decor-firefly-path fixed z-30"
          style={
            {
              left: `${fly.x}vw`,
              top: `${fly.y}vh`,
              '--fx': `${fly.dx}px`,
              '--fy': `${fly.dy}px`,
              '--drift-time': `${fly.drift}s`,
              animationDelay: `${fly.delay}s`,
            } as React.CSSProperties
          }
        >
          <span className="decor-firefly" style={{ '--pulse': `${fly.pulse}s`, animationDelay: `${fly.delay}s` } as React.CSSProperties} />
        </div>
      ))}
    </>
  )
}

// Altura da barra inferior no celular (inclui a área segura do iPhone).
function useTabBarHeight(): number {
  const [height, setHeight] = useState(64)
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('[data-tab-bar]')
    if (!bar) return
    const update = () => setHeight(bar.offsetHeight || 64)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  return height
}

// Borda direita da sidebar no desktop (muda ao recolher e expandir).
function useSidebarRight(): number | null {
  const [right, setRight] = useState<number | null>(null)
  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>('[data-sidebar]')
    if (!sidebar) return
    const update = () => setRight(sidebar.offsetWidth > 0 ? sidebar.getBoundingClientRect().right : null)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(sidebar)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])
  return right
}

interface FallingLeaf {
  id: number
  x: number
  leaf: number
  duration: number
  drift: number
  scale: number
}

// Uma folha cai a cada 6 a 14 s, no máximo 3 ao mesmo tempo. Com a aba
// escondida, não cai nada.
function FallingLeaves() {
  const [leaves, setLeaves] = useState<FallingLeaf[]>([])
  useEffect(() => {
    let timer = 0
    let next = 1
    const spawn = () => {
      if (!document.hidden) {
        const id = next++
        setLeaves((current) =>
          current.length >= 3
            ? current
            : [...current, { id, x: 4 + Math.random() * 90, leaf: Math.floor(Math.random() * 5), duration: 9 + Math.random() * 6, drift: 18 + Math.random() * 30, scale: Math.random() < 0.5 ? 2 : 3 }],
        )
      }
      timer = window.setTimeout(spawn, 6000 + Math.random() * 8000)
    }
    timer = window.setTimeout(spawn, 2500)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <>
      {leaves.map((item) => (
        <div
          key={item.id}
          data-falling-leaf
          className="decor-fall fixed top-0 z-30"
          style={{ left: `${item.x}vw`, '--fall': `${item.duration}s` } as React.CSSProperties}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setLeaves((current) => current.filter((leaf) => leaf.id !== item.id))
          }}
        >
          <div className="decor-sway" style={{ '--drift': `${item.drift}px` } as React.CSSProperties}>
            <div className="decor-flutter" style={{ '--flutter': `${1.4 + (item.id % 3) * 0.5}s` } as React.CSSProperties}>
              <PixelArtView art={leafArt(item.leaf)} scale={item.scale} />
            </div>
          </div>
        </div>
      ))}
    </>
  )
}
