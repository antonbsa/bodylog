import { useLayoutEffect, useRef, useState } from "react"

import { blendFrames, type ChartFrame } from "@/routes/trends/lib/chart-frame"

const DURATION_MS = 400

const easeInOut = (progress: number) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2

/** Moves the chart from what is on screen to `target` when `view` changes; any other change, such as a refetch, shows at once. */
export function useChartMotion(target: ChartFrame, view: string): ChartFrame {
  const [motion, setMotion] = useState<{
    from: ChartFrame
    progress: number
  } | null>(null)
  const frame = motion
    ? blendFrames(motion.from, target, motion.progress)
    : target
  const shownRef = useRef(frame)
  const viewRef = useRef(view)

  // Before the effect that records the frame, so a new view starts from the one the user is looking at.
  useLayoutEffect(() => {
    if (viewRef.current === view) {
      return
    }

    viewRef.current = view

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMotion(null)

      return
    }

    const from = shownRef.current
    let startedAt: number | undefined
    let request = requestAnimationFrame(function step(now) {
      startedAt ??= now

      const elapsed = (now - startedAt) / DURATION_MS

      if (elapsed >= 1) {
        setMotion(null)

        return
      }

      setMotion({ from, progress: easeInOut(elapsed) })
      request = requestAnimationFrame(step)
    })

    setMotion({ from, progress: 0 })

    return () => cancelAnimationFrame(request)
  }, [view])

  useLayoutEffect(() => {
    shownRef.current = frame
  })

  return frame
}
