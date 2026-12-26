import { useEffect, useRef, type RefObject } from "react"

// A touch held this long inspects the element; a quicker vertical drag still scrolls the page.
const HOLD_MS = 250

/** Locks vertical scroll while a touch that started on `hostRef` has been held; call `start` on pointer down and `end` on pointer up or cancel, which returns whether the touch was held. */
export function useHoldToInspect(hostRef: RefObject<HTMLElement | null>) {
  const holdingRef = useRef(false)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    const host = hostRef.current

    if (!host) {
      return
    }

    // touch-action can't change mid-gesture, so a held touch cancels the scroll on touchmove (must be non-passive).
    const keepFromScrolling = (event: TouchEvent) => {
      if (holdingRef.current && event.cancelable) {
        event.preventDefault()
      }
    }

    host.addEventListener("touchmove", keepFromScrolling, { passive: false })

    return () => {
      host.removeEventListener("touchmove", keepFromScrolling)
      window.clearTimeout(timerRef.current)
    }
  }, [hostRef])

  function end(): boolean {
    const wasHolding = holdingRef.current

    window.clearTimeout(timerRef.current)
    holdingRef.current = false

    return wasHolding
  }

  function start() {
    end()
    timerRef.current = window.setTimeout(() => {
      holdingRef.current = true
    }, HOLD_MS)
  }

  return { end, start }
}
