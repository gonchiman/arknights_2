import { useLayoutEffect, useRef, useState } from 'react'

export function usePlotWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(360)
  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return
    const measure = () => {
      const next = Math.floor(container.clientWidth)
      if (next > 0) setWidth(previous => previous === next ? previous : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
