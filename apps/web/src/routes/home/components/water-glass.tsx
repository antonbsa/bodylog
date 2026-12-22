import { useId } from "react"

import type { WaterPaceState } from "@domain/water"
import { cn } from "@/lib/utils"

const BODY = "M4 30 H60 L53 158 Q52.5 164 47 164 H17 Q11.5 164 11 158 Z"
const FULL_Y = 34
const EMPTY_Y = 164
const HEIGHT = 172
const VIEW_WIDTH = 72
const WIDTH = 58
const MOVE_TRANSITION = "transform 450ms cubic-bezier(.2,.8,.2,1)"

/** The level is linear in height, not volume, so a conical glass still reads as proportional. */
function levelY(ratio: number) {
  return EMPTY_Y - ratio * (EMPTY_Y - FULL_Y)
}

type WaterGlassProps = {
  expectedRatio: number
  fillRatio: number
  state: WaterPaceState
}

/** A conical glass filled to today's total, with a dashed line at the level expected now; decorative, the card's text says the same. */
export function WaterGlass({
  expectedRatio,
  fillRatio,
  state,
}: WaterGlassProps) {
  const id = useId()
  const clipId = `${id}-clip`
  const hatchId = `${id}-hatch`
  const isBehind = state === "behind"
  const waterY = levelY(fillRatio)
  const expectedY = levelY(expectedRatio)
  const showMark = state !== "reached" && expectedRatio > 0

  return (
    <svg
      aria-hidden="true"
      className="overflow-visible"
      data-slot="water-glass"
      height={(HEIGHT * WIDTH) / VIEW_WIDTH}
      viewBox={`-4 0 ${VIEW_WIDTH} ${HEIGHT}`}
      width={WIDTH}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={BODY} />
        </clipPath>
        <pattern
          height="6"
          id={hatchId}
          patternTransform="rotate(45)"
          patternUnits="userSpaceOnUse"
          width="6"
        >
          <line
            className="stroke-warning"
            opacity=".45"
            strokeWidth="1.5"
            x1="0"
            x2="0"
            y1="0"
            y2="6"
          />
        </pattern>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect className="fill-muted" height={HEIGHT} width="64" />
        {isBehind ? (
          <rect
            fill={`url(#${hatchId})`}
            height={HEIGHT}
            style={{
              transform: `translateY(${expectedY}px)`,
              transition: MOVE_TRANSITION,
            }}
            width="64"
          />
        ) : null}
        <g
          style={{
            transform: `translateY(${waterY}px)`,
            transition: MOVE_TRANSITION,
          }}
        >
          <rect className="fill-water-fill" height={HEIGHT} width="64" />
          {fillRatio > 0 ? (
            <rect className="fill-primary" height="2.5" width="64" />
          ) : null}
        </g>
      </g>
      <path
        className="fill-none stroke-muted-foreground/70"
        d={BODY}
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <line
        className="stroke-muted-foreground/70"
        strokeWidth="2"
        x1="4"
        x2="60"
        y1="30"
        y2="30"
      />
      {showMark ? (
        <g
          style={{
            transform: `translateY(${expectedY}px)`,
            transition: MOVE_TRANSITION,
          }}
        >
          <line
            className={cn(
              isBehind ? "stroke-warning" : "stroke-muted-foreground",
            )}
            strokeDasharray="4 3"
            strokeWidth="2"
            x1="-4"
            x2="68"
          />
        </g>
      ) : null}
    </svg>
  )
}
