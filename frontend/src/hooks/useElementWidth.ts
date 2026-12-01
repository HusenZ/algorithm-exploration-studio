import { type RefObject, useLayoutEffect, useRef, useState } from 'react'

/**
 * Track an element's rendered width so SVG can be drawn at 1:1 pixels (text stays
 * the same size at any container width). Falls back to `fallback` where
 * ResizeObserver is unavailable, such as in jsdom.
 */
export function useElementWidth<T extends HTMLElement>(fallback: number): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const update = () => {
      const measured = Math.floor(element.clientWidth)
      if (measured > 0) setWidth(measured)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width]
}
