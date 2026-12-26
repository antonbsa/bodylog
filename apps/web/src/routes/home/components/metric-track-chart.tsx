import { memo, useId, useMemo } from "react"

import { DATA_DURATION_MS, useChartMotion } from "@/hooks/use-chart-motion"
import { useLanguage } from "@/hooks/use-language"
import {
  blendFrames,
  getChartFrame,
  type ChartFrame,
  type ChartMark,
} from "@/lib/chart-frame"
import type { MetricTrend } from "@/lib/metric-trend"
import { formatFixed } from "@/lib/number-format"
import {
  getPeriodAverage,
  getYAxis,
  type MetricPoint,
} from "@/lib/trend-metrics"
import { cn } from "@/lib/utils"
import {
  DayMark,
  HaloText,
  WeekBands,
} from "@/routes/home/components/track-marks"
import {
  dayCenter,
  getAxisDays,
  type TimeAxis,
} from "@/routes/home/lib/time-axis"
import {
  blendPlots,
  PLOT_LEFT,
  PLOT_RIGHT,
  plotX,
  plotY,
  ROW_DURATION_MS,
  TRACK_HEIGHT,
  type TrackMode,
  type TrackPlot,
} from "@/routes/home/lib/track-geometry"

const PLOT: Record<TrackMode, TrackPlot> = {
  dim: { bottom: 11, height: TRACK_HEIGHT.dim, top: 11 },
  open: { bottom: 24, height: TRACK_HEIGHT.open, top: 34 },
  row: { bottom: 14, height: TRACK_HEIGHT.row, top: 14 },
}
/** Keeps the marks at the ends of the plot from being cut. */
const CLIP_PAD = 6
const LINE_WIDTH: Record<TrackMode, number> = { dim: 1.75, open: 3, row: 2.5 }
const MAX_WEEKLY_DOTS = 20
const DENSE_POINTS = 120
/** Room an end label takes; dots within it push the label away. */
const END_LABEL_WIDTH = 40

type ChartProps = {
  axis: TimeAxis
  mode: TrackMode
  trend: MetricTrend
  /** Names the metric and unit, so the chart knows a new one from a new period. */
  series: string
  width: number
}

/** What moves when the period, the unit or the row's height changes. */
type TrackFrame = { chart: ChartFrame; mode: TrackMode; plot: TrackPlot }

const blendTracks = (
  from: TrackFrame,
  to: TrackFrame,
  progress: number,
): TrackFrame => ({
  chart: blendFrames(from.chart, to.chart, progress),
  mode: to.mode,
  plot: blendPlots(from.plot, to.plot, progress),
})

const getDurationMs = (from: TrackFrame, to: TrackFrame) =>
  from.mode === to.mode ? DATA_DURATION_MS : ROW_DURATION_MS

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

/** Places a day and a value at rest, on a plot that may still be growing. */
function getPlacing({ axis, mode, trend, width }: ChartProps, plot: TrackPlot) {
  const scale = getScale(trend, mode)

  return {
    scale,
    x: (date: string, offset = 0) =>
      plotX(width, dayCenter(axis, date, offset)),
    y: (value: number) =>
      plotY(plot, (value - scale.min) / (scale.max - scale.min)),
  }
}

/** Everything but the day pointed at. Memoized, since the pointer moves many times a second over years of records. */
const MetricPlot = memo(function MetricPlot({
  frame,
  hasEndLabels,
  ...props
}: ChartProps & { frame: TrackFrame; hasEndLabels: boolean }) {
  const { language, t } = useLanguage()
  const clipId = useId()
  const { axis, mode, series, trend, width } = props
  const { goalLine, metric, weeks, window } = trend
  const { chart, plot } = frame
  const { height } = plot
  const { scale, x, y } = getPlacing(props, plot)
  const view = `${series}-${axis.start}-${axis.end}`
  const isOpen = mode === "open"
  const lineClass =
    mode === "dim" ? "stroke-muted-foreground" : "stroke-primary"
  const weekX = (index: number) => x(window.start, weeks[index].offset)
  const markX = (mark: ChartMark) => plotX(width, mark.x)
  const markY = (mark: ChartMark) => plotY(plot, mark.y)
  const toPolyline = (marks: ChartMark[]) =>
    marks.map((mark) => `${markX(mark)},${markY(mark)}`).join(" ")
  // Marks that come, go and stay differ in opacity, so each group is its own path.
  const synced = chart.dots.filter((dot) => !dot.pending)
  const opacities = [...new Set(synced.map((dot) => dot.opacity))]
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
      <clipPath id={clipId}>
        <rect
          height={height}
          width={width - PLOT_LEFT - PLOT_RIGHT + 2 * CLIP_PAD}
          x={PLOT_LEFT - CLIP_PAD}
          y={0}
        />
      </clipPath>

      {/* Keyed so the new bands, grid and labels fade in while the marks move. */}
      <g className="duration-200 animate-in fade-in-0" key={`${view}-bands`}>
        <WeekBands axis={axis} height={height} width={width} />
      </g>

      <g
        className="duration-200 animate-in fade-in-0"
        key={`${view}-${isOpen}-grid`}
      >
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
      </g>

      <g clipPath={`url(#${clipId})`}>
        {chart.goals.map(({ id, marks, opacity }) => (
          <polyline
            className="stroke-goal"
            data-testid="goal-line"
            fill="none"
            key={id}
            opacity={opacity}
            points={toPolyline(marks)}
            strokeDasharray="6 4"
            strokeWidth={1.5}
          />
        ))}

        {/* Paths of zero-length round strokes: a circle per day would be thousands of elements. */}
        {opacities.map((opacity, index) => (
          <path
            className="stroke-muted-foreground"
            d={synced
              .filter((dot) => dot.opacity === opacity)
              .map((dot) => `M${markX(dot)} ${markY(dot)}h0`)
              .join("")}
            key={index}
            opacity={0.5 * opacity}
            strokeLinecap="round"
            strokeWidth={window.points.length > DENSE_POINTS ? 2.6 : 4.4}
          />
        ))}
        {chart.dots
          .filter((dot) => dot.pending)
          .map((dot) => (
            <circle
              className="fill-card stroke-muted-foreground"
              cx={markX(dot)}
              cy={markY(dot)}
              data-pending=""
              key={dot.key}
              opacity={dot.opacity}
              r={3.2}
              strokeWidth={1.5}
            />
          ))}

        <polyline
          className={cn("transition-all duration-200", lineClass)}
          data-testid="weekly-line"
          fill="none"
          points={toPolyline(chart.line)}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={LINE_WIDTH[mode]}
        />
        {/* A single week has no line, only its dot. */}
        {(isOpen && weeks.length <= MAX_WEEKLY_DOTS) || weeks.length === 1
          ? chart.line.map((week) => (
              <circle
                className={
                  mode === "dim"
                    ? "fill-muted-foreground stroke-card"
                    : "fill-primary stroke-card"
                }
                cx={markX(week)}
                cy={markY(week)}
                key={week.key}
                opacity={week.opacity}
                r={4}
                strokeWidth={2}
              />
            ))
          : null}
      </g>

      <g className="duration-200 animate-in fade-in-0" key={`${view}-labels`}>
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
      </g>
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
  const { axis, mode, series, trend, width } = props
  const { goalLine, metric, weeks, window } = trend
  const target = useMemo(
    (): TrackFrame => ({
      chart: getChartFrame({
        axis: getScale(trend, mode),
        days: getAxisDays(axis),
        goalLine,
        points: window.points,
        series,
        start: window.start,
        weeks,
      }),
      mode,
      plot: PLOT[mode],
    }),
    [axis, goalLine, mode, series, trend, weeks, window],
  )
  const frame = useChartMotion(
    target,
    `${series}-${axis.start}-${axis.end}-${mode}`,
    blendTracks,
    getDurationMs,
  )
  const { height } = frame.plot
  const { x, y } = getPlacing(props, frame.plot)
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
      <MetricPlot
        {...props}
        frame={frame}
        hasEndLabels={mode === "open" && day === null}
      />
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
