import { useLayoutEffect, useState, type RefObject } from "react"

/** The element's width, kept up to date; `fallback` until it is laid out. */
export function useElementWidth(
  ref: RefObject<HTMLElement | null>,
  fallback: number,
): number {
  const [width, setWidth] = useState(fallback)

  useLayoutEffect(() => {
    const element = ref.current

    if (!element) {
      return
    }

    const measure = () => setWidth(element.clientWidth || fallback)

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(element)

    return () => observer.disconnect()
  }, [fallback, ref])

  return width
}
