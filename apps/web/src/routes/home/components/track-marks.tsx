import type { ReactNode } from "react"

import { addDays } from "@domain/date"
import { getWeekRange } from "@domain/week-range"
import { dayStart, type TimeAxis } from "@/routes/home/lib/time-axis"
import { plotX } from "@/routes/home/lib/track-geometry"

/** Shades for the current week and the one before it, the two the week's numbers compare. */
export function WeekBands({
  axis,
  height,
  width,
}: {
  axis: TimeAxis
  height: number
  width: number
}) {
  const { weekStartDate } = getWeekRange(axis.today)

  return [
    { opacity: 0.05, start: addDays(weekStartDate, -7) },
    { opacity: 0.12, start: weekStartDate },
  ].map(({ opacity, start }) => {
    const left = plotX(width, Math.max(0, dayStart(axis, start)))
    const right = plotX(width, dayStart(axis, addDays(start, 7)))

    return right > left ? (
      <rect
        className="fill-primary"
        height={height}
        key={start}
        opacity={opacity}
        width={right - left}
        x={left}
        y={0}
      />
    ) : null
  })
}

/** Text over a chart, with a halo that keeps it readable across lines and bars. */
export function HaloText({
  children,
  className,
  textAnchor,
  x,
  y,
}: {
  children: ReactNode
  className: string
  textAnchor: "end" | "start"
  x: number
  y: number
}) {
  return (
    <text
      className={className}
      paintOrder="stroke"
      strokeLinejoin="round"
      strokeWidth={4}
      textAnchor={textAnchor}
      x={x}
      y={y}
    >
      {children}
    </text>
  )
}

const LABEL_GAP = 9

/** The line of the day pointed at and what the metric says on it, on the side with more room. */
export function DayMark({
  height,
  note,
  noteY,
  text,
  textY,
  width,
  x,
}: {
  height: number
  note?: string | null
  noteY?: number
  text: string
  textY: number
  width: number
  x: number
}) {
  const isLeftward = x > width / 2
  const textX = x + (isLeftward ? -LABEL_GAP : LABEL_GAP)
  const textAnchor = isLeftward ? "end" : "start"

  return (
    <>
      <line
        className="stroke-foreground"
        data-testid="day-mark"
        opacity={0.45}
        x1={x}
        x2={x}
        y1={0}
        y2={height}
      />
      <HaloText
        className="fill-foreground stroke-card text-sm font-bold tabular-nums"
        textAnchor={textAnchor}
        x={textX}
        y={textY}
      >
        {text}
      </HaloText>
      {note ? (
        <HaloText
          className="fill-muted-foreground stroke-card text-xs font-medium tabular-nums"
          textAnchor={textAnchor}
          x={textX}
          y={noteY ?? textY + 16}
        >
          {note}
        </HaloText>
      ) : null}
    </>
  )
}
