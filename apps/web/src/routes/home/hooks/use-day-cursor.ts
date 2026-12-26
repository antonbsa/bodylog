import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react"

import { useHoldToInspect } from "@/hooks/use-hold-to-inspect"
import { nearestDay, type TimeAxis } from "@/routes/home/lib/time-axis"
import { plotFraction } from "@/routes/home/lib/track-geometry"

const CHART_SELECTOR = "[data-track-chart]"

/** The day pointed at in every chart of the card. `dates` are the recorded days, oldest first; `railRef` is an element as wide as the charts. */
export function useDayCursor({
  axis,
  cardRef,
  dates,
  railRef,
}: {
  axis: TimeAxis
  cardRef: RefObject<HTMLElement | null>
  dates: readonly string[]
  railRef: RefObject<HTMLElement | null>
}) {
  const [picked, setDate] = useState<string | null>(null)
  const hold = useHoldToInspect(cardRef)
  const wasHeldRef = useRef(false)
  // A day that left the period, or lost its record, is no longer pointed at.
  const date = picked !== null && dates.includes(picked) ? picked : null

  function pointAt(event: PointerEvent<HTMLElement>): boolean {
    const rail = railRef.current?.getBoundingClientRect()

    if (!rail || !(event.target as Element).closest(CHART_SELECTOR)) {
      setDate(null)

      return false
    }

    setDate(
      nearestDay(
        dates,
        axis,
        plotFraction(rail.width, event.clientX - rail.left),
      ),
    )

    return true
  }

  function moveTo(event: KeyboardEvent<HTMLElement>) {
    const last = dates.length - 1
    const index = date === null ? last + 1 : dates.indexOf(date)
    const targets: Partial<Record<string, number>> = {
      ArrowDown: index - 1,
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      End: last,
      Home: 0,
    }
    const target = targets[event.key]

    if (event.key === "Escape") {
      setDate(null)
    } else if (target !== undefined && last >= 0) {
      event.preventDefault()
      setDate(dates[Math.min(last, Math.max(0, target))])
    }
  }

  return {
    cardProps: {
      // Letting go after a held touch ends the reading; its click must not expand the row under it.
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        const isKeyboardClick = event.detail === 0

        if (wasHeldRef.current && !isKeyboardClick) {
          wasHeldRef.current = false
          event.preventDefault()
          event.stopPropagation()
        }
      },
      onPointerCancel: () => {
        hold.end()
      },
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        wasHeldRef.current = false

        if (pointAt(event) && event.pointerType !== "mouse") {
          hold.start()
        }
      },
      // A lifted finger leaves the element too, and its day stays readable.
      onPointerLeave: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === "mouse") {
          setDate(null)
        }
      },
      onPointerMove: pointAt,
      onPointerUp: () => {
        wasHeldRef.current = hold.end()
      },
    },
    date,
    onRailKeyDown: moveTo,
  }
}
