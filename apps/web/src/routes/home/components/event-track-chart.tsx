import { memo } from "react"

import { addDays } from "@domain/date"
import { useLanguage } from "@/hooks/use-language"
import { formatMonthYear, formatWeekRange } from "@/lib/date-format"
import {
  getDaysAxis,
  type EventBar,
  type EventBars,
  type EventMetric,
} from "@/lib/event-bars"
import { getEventTones, SEGMENT_GAP, segmentPath } from "@/lib/event-tones"
import { DayMark, WeekBands } from "@/routes/home/components/track-marks"
import { dayCenter, dayStart, type TimeAxis } from "@/routes/home/lib/time-axis"
import {
  PLOT_LEFT,
  PLOT_RIGHT,
  plotX,
  TRACK_HEIGHT,
  type TrackMode,
} from "@/routes/home/lib/track-geometry"

const PADDING: Record<TrackMode, { bottom: number; top: number }> = {
  dim: { bottom: 7, top: 9 },
  open: { bottom: 18, top: 20 },
  row: { bottom: 8, top: 12 },
}
const MAX_BAR_GAP = 4
const BAR_GAP_SHARE = 0.12
/** A short history has few, wide columns. */
const MAX_BAR_WIDTH = 48

type ChartProps = {
  axis: TimeAxis
  data: EventBars
  metric: EventMetric
  mode: TrackMode
  width: number
}

/** The column of a bar, cut where the axis ends: the current month goes on past this week. */
function getColumn(axis: TimeAxis, width: number, { end, start }: EventBar) {
  const left = plotX(width, dayStart(axis, start))
  const right = plotX(width, Math.min(1, dayStart(axis, addDays(end, 1))))

  return { left, width: right - left }
}

const EventPlot = memo(function EventPlot({
  axis,
  data,
  metric,
  mode,
  pointedBar,
  width,
}: ChartProps & { pointedBar: string | null }) {
  const height = TRACK_HEIGHT[mode]
  const isOpen = mode === "open"
  const { max, ticks } = getDaysAxis(data)
  const tones = getEventTones(metric.maxLevel)
  const { bottom, top } = PADDING[mode]
  const y = (days: number) =>
    height - bottom - (days / max) * (height - top - bottom)

  function renderBar(bar: EventBar) {
    const column = getColumn(axis, width, bar)
    const gap = Math.min(MAX_BAR_GAP, column.width * BAR_GAP_SHARE)
    const barWidth = Math.min(MAX_BAR_WIDTH, column.width - 2 * gap)
    const x = column.left + (column.width - barWidth) / 2

    // The levels would be unreadable stripes in a short row, so only the expanded chart has them.
    if (!isOpen) {
      return bar.days > 0 ? (
        <path
          className={mode === "dim" ? "fill-muted-foreground" : "fill-primary"}
          d={segmentPath(x, y(bar.days), y(0), barWidth, true)}
        />
      ) : null
    }

    let below = 0

    return bar.daysByLevel
      .map((days, level) => ({ days, level }))
      .reverse()
      .map(({ days, level }) => {
        if (days === 0) {
          return null
        }

        const segmentBottom = y(below) - (below > 0 ? SEGMENT_GAP : 0)

        below += days

        return (
          <path
            className={tones[level].fill}
            d={segmentPath(
              x,
              y(below),
              segmentBottom,
              barWidth,
              below === bar.days,
            )}
            key={level}
          />
        )
      })
  }

  return (
    <>
      <WeekBands axis={axis} height={height} width={width} />

      {(isOpen ? ticks : [0]).map((tick) => (
        <line
          className="stroke-border"
          key={tick}
          x1={PLOT_LEFT}
          x2={width - PLOT_RIGHT}
          y1={y(tick)}
          y2={y(tick)}
        />
      ))}
      {(isOpen ? ticks : [0, max]).map((tick) => (
        <text
          className="fill-muted-foreground text-xs tabular-nums"
          key={tick}
          x={width - PLOT_RIGHT + 8}
          y={y(tick) + 4}
        >
          {tick}
        </text>
      ))}

      {data.bars.map((bar) => (
        <g
          data-days={bar.days}
          data-testid="event-bar"
          key={bar.start}
          opacity={
            mode === "dim"
              ? 0.6
              : pointedBar !== null && pointedBar !== bar.start
                ? 0.55
                : 1
          }
        >
          {renderBar(bar)}
        </g>
      ))}
    </>
  )
})

/** The days an event metric happened, as bars on the shared axis, and what happened on the day pointed at. */
export function EventTrackChart({
  day,
  label,
  ...props
}: ChartProps & {
  day: { date: string; text: string } | null
  /** The metric or the joint, for the accessible name. */
  label: string
}) {
  const { language, t } = useLanguage()
  const { axis, data, metric, mode, width } = props
  const height = TRACK_HEIGHT[mode]
  const isOpen = mode === "open"
  const bar = day
    ? data.bars.find(({ end, start }) => day.date >= start && day.date <= end)
    : undefined
  const column = bar ? getColumn(axis, width, bar) : null

  function describe({
    days,
    end,
    highestLevel,
    recordedDays,
    start,
  }: EventBar): string {
    const range =
      data.unit === "week"
        ? formatWeekRange(language, start, end)
        : formatMonthYear(language, start)
    const level =
      metric.maxLevel === null || highestLevel === null
        ? ""
        : ` · ${t("trends.events.upTo", { level: highestLevel, max: metric.maxLevel })}`

    return `${range}: ${t("trends.events.barDays", { count: recordedDays, days })}${level}`
  }

  return (
    <svg
      aria-label={t("trends.events.chart", { days: data.days, metric: label })}
      className="block"
      data-testid="event-track-chart"
      height={height}
      role="img"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
    >
      {isOpen && column ? (
        <rect
          className="fill-muted"
          height={height}
          width={column.width}
          x={column.left}
          y={0}
        />
      ) : null}
      <EventPlot {...props} pointedBar={bar?.start ?? null} />
      {day ? (
        <DayMark
          height={height}
          note={isOpen && bar ? describe(bar) : null}
          text={day.text}
          textY={isOpen ? 16 : height / 2 + 4}
          width={width}
          x={plotX(width, dayCenter(axis, day.date))}
        />
      ) : null}
    </svg>
  )
}
