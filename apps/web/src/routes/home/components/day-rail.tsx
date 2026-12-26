import type { KeyboardEvent, RefObject } from "react"

import { useLanguage } from "@/hooks/use-language"
import { formatAxisDate, formatDayLabel } from "@/lib/date-format"
import {
  dayCenter,
  getAxisDates,
  type TimeAxis,
} from "@/routes/home/lib/time-axis"
import { PLOT_LEFT, plotX } from "@/routes/home/lib/track-geometry"
import { daysBetween } from "@domain/date"

const HEIGHT = 24
/** From here on a label is a month and a year. */
const LONG_RANGE_DAYS = 200

/** The dates above the charts, and the one tab stop that moves the day pointed at in all of them. */
export function DayRail({
  axis,
  date,
  dates,
  describeDay,
  onKeyDown,
  railRef,
  width,
}: {
  axis: TimeAxis
  date: string | null
  /** The recorded days the slider moves over, oldest first. */
  dates: readonly string[]
  /** Every value of a day, for screen readers. */
  describeDay: (date: string) => string
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  railRef: RefObject<HTMLDivElement | null>
  width: number
}) {
  const { language, t } = useLanguage()
  const isLong = daysBetween(axis.start, axis.today) > LONG_RANGE_DAYS
  const last = Math.max(0, dates.length - 1)

  return (
    <div className="flex items-center">
      <span
        className="w-track-label shrink-0 pl-4 text-sm font-semibold tabular-nums"
        data-testid="pointed-day"
      >
        {date === null ? null : formatDayLabel(language, date)}
      </span>
      <div
        aria-label={t("home.tracks.cursor")}
        aria-valuemax={last}
        aria-valuemin={0}
        aria-valuenow={date === null ? last : dates.indexOf(date)}
        aria-valuetext={
          date === null
            ? t("home.tracks.cursor.hint")
            : `${formatDayLabel(language, date)}: ${describeDay(date)}`
        }
        className="min-w-0 flex-1 touch-pan-y rounded-md outline-none select-none touch-callout-none focus-visible:ring-3 focus-visible:ring-ring/50"
        data-track-chart=""
        onKeyDown={onKeyDown}
        ref={railRef}
        role="slider"
        tabIndex={0}
      >
        <svg
          aria-hidden="true"
          className="block animate-in duration-200 fade-in-0"
          height={HEIGHT}
          key={`${axis.start}-${axis.end}`}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width={width}
        >
          {getAxisDates(axis).map((item, index) => (
            <text
              className="fill-muted-foreground text-xs tabular-nums"
              key={item}
              textAnchor={index === 0 ? "start" : "middle"}
              x={index === 0 ? PLOT_LEFT : plotX(width, dayCenter(axis, item))}
              y={16}
            >
              {formatAxisDate(language, item, isLong)}
            </text>
          ))}
        </svg>
      </div>
    </div>
  )
}
