import { useEffect, useRef, useState } from 'react'

export function useWideBoard() {
  const root = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  function expand() {
    setWide(true)
    // The full-window layout also works in browsers without element fullscreen.
    void root.current?.requestFullscreen?.().catch(() => {})
  }

  function close() {
    if (document.fullscreenElement === root.current && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    }
    setWide(false)
  }

  useEffect(() => {
    const element = root.current
    if (!wide || !element) return
    const outside: HTMLElement[] = []
    for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
          outside.push(sibling)
          sibling.inert = true
        }
      }
    }
    const button = toggle.current
    button?.focus({ preventScroll: true })
    function sync() {
      if (!document.fullscreenElement) setWide(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.fullscreenElement) setWide(false)
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('keydown', escape)
      outside.forEach((sibling) => { sibling.inert = false })
      button?.focus({ preventScroll: true })
    }
  }, [wide])

  return { root, wide, toggle, onToggle: wide ? close : expand }
}
