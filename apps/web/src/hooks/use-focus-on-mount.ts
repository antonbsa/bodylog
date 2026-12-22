import { useEffect, useRef } from "react"

/** Focuses the element on mount, so a route change lands on the new screen for assistive tech. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])

  return ref
}
