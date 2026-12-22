import { useLayoutEffect, useRef } from "react"

import { cn } from "@/lib/utils"

/** The fill behind the checked segment, sliding to the next one. Its parent is `relative` and its siblings carry `data-state`. */
export function SegmentIndicator({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  // No dependencies: a new value or new labels re-render the control, and both can move the fill.
  useLayoutEffect(() => {
    const indicator = ref.current

    if (indicator) {
      moveToChecked(indicator, true)
    }
  })

  useLayoutEffect(() => {
    const indicator = ref.current

    if (!indicator?.parentElement) {
      return
    }

    const observer = new ResizeObserver(() => moveToChecked(indicator, false))

    observer.observe(indicator.parentElement)

    return () => observer.disconnect()
  }, [])

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0 rounded-md bg-segment-on opacity-0 shadow-xs transition-all duration-200 ease-out dark:shadow-none",
        className,
      )}
      data-slot="segment-indicator"
      ref={ref}
    />
  )
}

function moveToChecked(indicator: HTMLElement, animate: boolean) {
  const checked = indicator.parentElement?.querySelector<HTMLElement>(
    ':scope > [data-state="checked"]',
  )

  if (!checked) {
    indicator.style.opacity = "0"

    return
  }

  const isShown = indicator.style.opacity === "1"

  // Appearing or resizing isn't a move, so the fill jumps instead of sliding in from its old place.
  if (!animate || !isShown) {
    indicator.style.transitionProperty = isShown ? "none" : "opacity"
  }

  indicator.style.width = `${checked.offsetWidth}px`
  indicator.style.height = `${checked.offsetHeight}px`
  indicator.style.transform = `translate(${checked.offsetLeft}px, ${checked.offsetTop}px)`
  indicator.style.opacity = "1"

  // Reading the layout applies the styles above before transitions are back on.
  indicator.getBoundingClientRect()
  indicator.style.transitionProperty = ""
}
