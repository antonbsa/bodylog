import { memo } from "react"

import { useLanguage } from "@/hooks/use-language"
import type { MetricTrend } from "@/lib/metric-trend"
import { formatFixed } from "@/lib/number-format"
import {
  getPeriodAverage,
  getYAxis,
  type MetricPoint,
} from "@/lib/trend-metrics"
import {
  DayMark,
  HaloText,
  WeekBands,
} from "@/routes/home/components/track-marks"
import { dayCenter, type TimeAxis } from "@/routes/home/lib/time-axis"
import {
  PLOT_LEFT,
  PLOT_RIGHT,
  plotX,
  TRACK_HEIGHT,
  type TrackMode,
} from "@/routes/home/lib/track-geometry"

const PADDING: Record<TrackMode, { bottom: number; top: number }> = {
  dim: { bottom: 11, top: 11 },
  open: { bottom: 24, top: 34 },
  row: { bottom: 14, top: 14 },
}
const LINE_WIDTH: Record<TrackMode, number> = { dim: 1.75, open: 3, row: 2.5 }
const MAX_WEEKLY_DOTS = 20
const DENSE_POINTS = 120
/** Room an end label takes; dots within it push the label away. */
const END_LABEL_WIDTH = 40

type ChartProps = {
  axis: TimeAxis
  mode: TrackMode
  trend: MetricTrend
  width: number
}

/** The values a chart spans: round ticks when expanded, the extremes themselves in a short row. */
function getScale({ goalLine, window }: MetricTrend, mode: TrackMode) {
  const values = [
    ...window.points.map((point) => point.value),
    ...goalLine.flatMap(({ points }) => points.map((point) => point.value)),
  ]

  if (mode === "open") {
    return getYAxis(values)
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  // A flat metric would otherwise read as a jagged one.
  const margin = max - min < 1 ? 0.5 : 0

  return {
    max: max + margin,
    min: min - margin,
    step: null,
    ticks: [max + margin, min - margin],
  }
}

function getPlot({ axis, mode, trend, width }: ChartProps) {
  const height = TRACK_HEIGHT[mode]
  const scale = getScale(trend, mode)
  const { bottom, top } = PADDING[mode]

  return {
    height,
    scale,
    x: (date: string, offset = 0) =>
      plotX(width, dayCenter(axis, date, offset)),
    y: (value: number) =>
      top +
      ((scale.max - value) / (scale.max - scale.min)) * (height - top - bottom),
  }
}

/** Everything but the day pointed at. Memoized, since the pointer moves many times a second over years of records. */
const MetricPlot = memo(function MetricPlot({
  hasEndLabels,
  ...props
}: ChartProps & { hasEndLabels: boolean }) {
  const { language, t } = useLanguage()
  const { axis, mode, trend, width } = props
  const { goalLine, metric, weeks, window } = trend
  const { height, scale, x, y } = getPlot(props)
  const isOpen = mode === "open"
  const lineClass =
    mode === "dim" ? "stroke-muted-foreground" : "stroke-primary"
  const weekX = (index: number) => x(window.start, weeks[index].offset)
  const synced = window.points.filter((point) => !point.pending)
  const goalEnd = goalLine.at(-1)?.points.at(-1)
  const lastWeek = weeks.at(-1)
  // The goal's name and the last average go on opposite sides of their lines, which end next to each other.
  const isGoalAbove =
    goalEnd !== undefined &&
    lastWeek !== undefined &&
    goalEnd.value > lastWeek.average

  function endLabelY(index: number): number {
    const nearby = window.points
      .filter(
        (point) => Math.abs(x(point.date) - weekX(index)) < END_LABEL_WIDTH,
      )
      .map((point) => y(point.value))

    return isGoalAbove && weeks[index] === lastWeek
      ? Math.min(height - 6, Math.max(y(weeks[index].average), ...nearby) + 20)
      : Math.max(16, Math.min(y(weeks[index].average), ...nearby) - 12)
  }

  return (
    <>
      <WeekBands axis={axis} height={height} width={width} />

      {scale.ticks.map((tick) => (
        <g key={tick}>
          {isOpen ? (
            <line
              className="stroke-border"
              x1={PLOT_LEFT}
              x2={width - PLOT_RIGHT}
              y1={y(tick)}
              y2={y(tick)}
            />
          ) : null}
          <text
            className="fill-muted-foreground text-xs tabular-nums"
            x={width - PLOT_RIGHT + 8}
            y={y(tick) + 4}
          >
            {formatFixed(
              language,
              tick,
              scale.step !== null && scale.step >= 1 ? 0 : 1,
            )}
          </text>
        </g>
      ))}

      {goalLine.map(({ goalId, points }) => (
        <polyline
          className="stroke-goal"
          data-testid="goal-line"
          fill="none"
          key={goalId}
          points={points
            .map((point) => `${x(point.date)},${y(point.value)}`)
            .join(" ")}
          strokeDasharray="6 4"
          strokeWidth={1.5}
        />
      ))}

      {/* One path of zero-length round strokes: a circle per day would be thousands of elements. */}
      <path
        className="stroke-muted-foreground"
        d={synced
          .map((point) => `M${x(point.date)} ${y(point.value)}h0`)
          .join("")}
        opacity={0.5}
        strokeLinecap="round"
        strokeWidth={synced.length > DENSE_POINTS ? 2.6 : 4.4}
      />
      {window.points
        .filter((point) => point.pending)
        .map((point) => (
          <circle
            className="fill-card stroke-muted-foreground"
            cx={x(point.date)}
            cy={y(point.value)}
            data-pending=""
            key={point.date}
            r={3.2}
            strokeWidth={1.5}
          />
        ))}

      <polyline
        className={lineClass}
        data-testid="weekly-line"
        fill="none"
        points={weeks
          .map((week, index) => `${weekX(index)},${y(week.average)}`)
          .join(" ")}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={LINE_WIDTH[mode]}
      />
      {/* A single week has no line, only its dot. */}
      {(isOpen && weeks.length <= MAX_WEEKLY_DOTS) || weeks.length === 1
        ? weeks.map((week, index) => (
            <circle
              className={
                mode === "dim"
                  ? "fill-muted-foreground stroke-card"
                  : "fill-primary stroke-card"
              }
              cx={weekX(index)}
              cy={y(week.average)}
              key={week.weekStartDate}
              r={4}
              strokeWidth={2}
            />
          ))
        : null}

      {isOpen && goalEnd ? (
        <HaloText
          className="fill-goal stroke-card text-xs font-semibold"
          textAnchor="end"
          x={x(goalEnd.date) - 4}
          y={
            isGoalAbove || y(goalEnd.value) + 16 > height - 4
              ? y(goalEnd.value) - 8
              : y(goalEnd.value) + 16
          }
        >
          {t("trends.legend.goal")}
        </HaloText>
      ) : null}

      {isOpen && hasEndLabels
        ? weeks.map((week, index) => {
            const isLast = index === weeks.length - 1
            const isFirst = index === 0
            const last = weekX(weeks.length - 1)

            // On a short history the first label would run into the last one.
            if (
              !isLast &&
              (!isFirst || last - weekX(0) < 2 * END_LABEL_WIDTH)
            ) {
              return null
            }

            return (
              <HaloText
                className="fill-primary stroke-card text-base font-bold tabular-nums"
                key={week.weekStartDate}
                textAnchor={isLast ? "end" : "start"}
                x={
                  isLast
                    ? Math.min(weekX(index), width - PLOT_RIGHT - 4)
                    : Math.max(weekX(index) - 4, PLOT_LEFT + 2)
                }
                y={endLabelY(index)}
              >
                {formatFixed(language, week.average, metric.decimals)}
              </HaloText>
            )
          })
        : null}
    </>
  )
})

/** An averaged metric on the shared axis: daily dots, the weekly line, the goal line and the day pointed at. */
export function MetricTrackChart({
  day,
  ...props
}: ChartProps & {
  day: { date: string; point: MetricPoint | undefined } | null
}) {
  const { language, t } = useLanguage()
  const { mode, trend, width } = props
  const { metric, window } = trend
  const { height, x, y } = getPlot(props)
  const format = (value: number) =>
    formatFixed(language, value, metric.decimals)

  return (
    <svg
      aria-label={t("trends.chart.label", {
        metric: metric.label(t),
        unit: metric.unit,
        value: format(getPeriodAverage(window.points)),
      })}
      className="block"
      data-testid="metric-track-chart"
      height={height}
      role="img"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
    >
      <MetricPlot {...props} hasEndLabels={mode === "open" && day === null} />
      {day ? (
        <>
          <DayMark
            height={height}
            text={
              day.point
                ? `${format(day.point.value)} ${metric.unit}`
                : t("home.tracks.noValue")
            }
            textY={
              day.point
                ? Math.min(height - 8, Math.max(14, y(day.point.value) - 7))
                : height / 2 + 4
            }
            width={width}
            x={x(day.date)}
          />
          {day.point ? (
            <circle
              className="fill-foreground stroke-card"
              cx={x(day.date)}
              cy={y(day.point.value)}
              r={4.5}
              strokeWidth={2}
            />
          ) : null}
        </>
      ) : null}
    </svg>
  )
}
