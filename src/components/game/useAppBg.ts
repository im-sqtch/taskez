import { useEffect, useState } from 'react'

// O [data-app-bg] do AppShell, onde fica o fundo.
export function useAppBg(): HTMLElement | null {
  const find = () => document.querySelector<HTMLElement>('[data-app-bg]')
  const [host, setHost] = useState<HTMLElement | null>(find)
  useEffect(() => {
    if (host) return
    const observer = new MutationObserver(() => {
      const element = find()
      if (element) {
        setHost(element)
        observer.disconnect()
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [host])
  return host
}
