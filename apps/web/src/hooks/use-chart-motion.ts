import { useLayoutEffect, useRef, useState } from "react"

/** How long marks take to reach new data. */
export const DATA_DURATION_MS = 400

/** The same curve as `--ease-chart` in tokens.css, so a chart and the row around it grow together. */
const easeInOut = (progress: number) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2

/** Moves the chart from what is on screen to `target` when `view` changes; any other change, such as a refetch, shows at once. */
export function useChartMotion<Frame>(
  target: Frame,
  view: string,
  /** The frame part of the way between two others. */
  blend: (from: Frame, to: Frame, progress: number) => Frame,
  getDurationMs: (from: Frame, to: Frame) => number = () => DATA_DURATION_MS,
): Frame {
  const [motion, setMotion] = useState<{
    from: Frame
    progress: number
  } | null>(null)
  const frame = motion ? blend(motion.from, target, motion.progress) : target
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
    const durationMs = getDurationMs(from, target)
    let startedAt: number | undefined
    let request = requestAnimationFrame(function step(now) {
      startedAt ??= now

      const elapsed = (now - startedAt) / durationMs

      if (elapsed >= 1) {
        setMotion(null)

        return
      }

      setMotion({ from, progress: easeInOut(elapsed) })
      request = requestAnimationFrame(step)
    })

    setMotion({ from, progress: 0 })

    return () => cancelAnimationFrame(request)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new view starts a move; a new target or function mid-move must not restart it
  }, [view])

  useLayoutEffect(() => {
    shownRef.current = frame
  })

  return frame
}
