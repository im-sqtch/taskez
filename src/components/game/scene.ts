import { useEffect, useState } from 'react'

// Peças comuns das cenas dos temas com paisagem (TEMAS.md): o enquadramento
// que prende as animações à imagem do fundo e a máscara dos cabeçalhos
// transparentes.

// Tamanho da imagem; cada cena acrescenta os seus pontos, em pixels da imagem.
export interface LandscapeSize {
  width: number
  height: number
}

export interface Frame<L extends LandscapeSize> {
  scale: number
  // Converte um ponto da imagem em pixels da camada.
  at: (x: number, y: number) => [number, number]
  land: L
}

// Mesmo enquadramento do fundo (cover, alinhado embaixo): a versão
// horizontal no computador e a vertical no celular.
export function useFrame<L extends LandscapeSize>(host: HTMLElement, wide: L, tall: L): Frame<L> | null {
  const [size, setSize] = useState<{ width: number; height: number; wide: boolean } | null>(null)
  useEffect(() => {
    const wideQuery = window.matchMedia('(min-width: 1024px)')
    const update = () => setSize({ width: host.clientWidth, height: host.clientHeight, wide: wideQuery.matches })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(host)
    wideQuery.addEventListener('change', update)
    return () => {
      observer.disconnect()
      wideQuery.removeEventListener('change', update)
    }
  }, [host])
  if (!size || !size.width || !size.height) return null
  const land = size.wide ? wide : tall
  const scale = Math.max(size.width / land.width, size.height / land.height)
  const offsetX = (size.width - land.width * scale) / 2
  const offsetY = size.height - land.height * scale
  return { scale, land, at: (x, y) => [offsetX + x * scale, offsetY + y * scale] }
}

// Os cabeçalhos grudados ficam transparentes, mostrando a paisagem. Para a
// lista não aparecer atrás do título ao rolar, o que vem depois de cada
// cabeçalho ganha uma máscara que o apaga acima da borda de baixo dele.
const HEADERS = '.bg-base.sticky'
const FADE = 14

export function useHeaderFade() {
  useEffect(() => {
    let frame = 0
    let masked = new Set<HTMLElement>()
    const clear = (element: HTMLElement) => {
      element.style.removeProperty('mask-image')
      element.style.removeProperty('-webkit-mask-image')
    }
    const update = () => {
      frame = 0
      const next = new Set<HTMLElement>()
      for (const header of document.querySelectorAll<HTMLElement>(HEADERS)) {
        if (getComputedStyle(header).position !== 'sticky') continue
        const bottom = header.getBoundingClientRect().bottom
        for (let sibling = header.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
          if (!(sibling instanceof HTMLElement)) continue
          const hidden = bottom - sibling.getBoundingClientRect().top
          if (hidden <= 0) continue
          const mask = `linear-gradient(to bottom, transparent ${hidden}px, black ${hidden + FADE}px)`
          sibling.style.setProperty('mask-image', mask)
          sibling.style.setProperty('-webkit-mask-image', mask)
          next.add(sibling)
        }
      }
      for (const element of masked) if (!next.has(element)) clear(element)
      masked = next
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    schedule()
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      observer.disconnect()
      masked.forEach(clear)
    }
  }, [])
}

export function gaussian(): number {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
