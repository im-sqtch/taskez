import { useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { PixelArtView } from '@/components/game/ItemIcon'
import { leafArt, leafDataUri, PLANT_FERN, PLANT_PURPLE, PLANT_SPROUT, vineArt } from '@/lib/themeDecorArt'
import { useGameStore } from '@/store/gameStore'
import { useThemeStore } from '@/store/themeStore'

// Decoração animada do tema game padrão (Floresta): plantas saindo de trás
// da sidebar (desktop) ou da barra inferior (celular), trepadeiras penduradas
// nas bordas, folhas pousadas em alguns cards (CSS, data-theme-decor) e folhas
// caindo de vez em quando. Tudo sem cliques (pointer-events-none) e, com
// "reduzir movimento", parado e sem folhas caindo.

export function ThemeDecor() {
  const theme = useThemeStore((s) => s.theme)
  const active = useGameStore((s) => Boolean(s.profile?.enabled && s.profile.themeEffects && s.profile.palette === 'forest'))
  if (theme !== 'game' || !active) return null
  return <ForestDecor />
}

const VINE_LEFT = vineArt(46, 1)
const VINE_RIGHT = vineArt(34, 4)
const VINE_MOBILE = vineArt(26, 2)

function ForestDecor() {
  const reduceMotion = useReducedMotion()
  const sidebarRight = useSidebarRight()

  // Folhas pousadas nos cards e na sidebar (ver index.css).
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme-decor', 'forest')
    ;[2, 3, 4, 0, 1].forEach((leaf, index) => root.style.setProperty(`--decor-leaf-${index + 1}`, leafDataUri(leaf)))
    return () => {
      root.removeAttribute('data-theme-decor')
      for (let index = 1; index <= 5; index++) root.style.removeProperty(`--decor-leaf-${index}`)
    }
  }, [])

  const sway = reduceMotion ? undefined : 'decor-vine'
  const plant = reduceMotion ? undefined : 'decor-plant'
  return (
    <div aria-hidden data-theme-decor-layer className="pointer-events-none">
      {/* Desktop: plantas atrás da sidebar e trepadeiras nas duas bordas. */}
      {sidebarRight !== null && (
        <div className="hidden lg:block">
          <div className="fixed bottom-0 z-10 flex items-end gap-1" style={{ left: sidebarRight - 6 }}>
            <PixelArtView art={PLANT_FERN} scale={4} className={plant} />
            <PixelArtView art={PLANT_PURPLE} scale={3} className={plant} />
          </div>
          <div className="fixed top-0 z-10" style={{ left: sidebarRight - 13 }}>
            <PixelArtView art={VINE_LEFT} scale={3} className={sway} />
          </div>
          <div className="fixed right-1 top-0 z-10">
            <PixelArtView art={VINE_RIGHT} scale={3} className={sway} />
          </div>
        </div>
      )}
      {/* Celular: plantas saindo de trás da barra inferior e uma trepadeira no canto. */}
      <div className="lg:hidden">
        <div className="fixed left-1 z-30 flex items-end" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 54px)' }}>
          <PixelArtView art={PLANT_FERN} scale={3} className={plant} />
          <PixelArtView art={PLANT_SPROUT} scale={2} className={plant} />
        </div>
        <div className="fixed right-1 z-30 flex items-end" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 54px)' }}>
          <PixelArtView art={PLANT_PURPLE} scale={3} className={plant} />
        </div>
        <div className="fixed right-0 z-10" style={{ top: 'env(safe-area-inset-top)' }}>
          <PixelArtView art={VINE_MOBILE} scale={2} className={sway} />
        </div>
      </div>
      {!reduceMotion && <FallingLeaves />}
    </div>
  )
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
            <PixelArtView art={leafArt(item.leaf)} scale={item.scale} />
          </div>
        </div>
      ))}
    </>
  )
}
