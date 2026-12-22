import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react"

import { useHoldToInspect } from "@/hooks/use-hold-to-inspect"
import { useLanguage } from "@/hooks/use-language"
import { formatAxisDate, formatRowDate } from "@/lib/date-format"
import { addDays, daysBetween } from "@domain/date"
import { getWeekRange } from "@domain/week-range"
import type { GoalLineSegment } from "@/routes/trends/lib/goal-line"
import { formatFixed } from "@/lib/number-format"
import { useChartMotion } from "@/routes/trends/hooks/use-chart-motion"
import { getChartFrame, type ChartMark } from "@/routes/trends/lib/chart-frame"
import {
  getYAxis,
  type MetricPoint,
  type TrendMetric,
  type WeeklyAverage,
} from "@/routes/trends/lib/trend-metrics"

const HEIGHT = 240
const MARGIN = { bottom: 26, left: 40, right: 8, top: 10 }
// Keeps edge dots from being clipped by the plot area.
const PLOT_PAD = 6
const FALLBACK_WIDTH = 326
const LONG_RANGE_DAYS = 200
const MAX_WEEKLY_DOTS = 20
const DENSE_POINTS = 120

type TrendChartProps = {
  end: string
  goalLine: GoalLineSegment[]
  metric: TrendMetric
  points: MetricPoint[]
  /** Names the metric and unit, so the chart knows a new one from a new period. */
  series: string
  start: string
  weeks: WeeklyAverage[]
}

/** Hand-drawn SVG line chart: muted daily dots, accent weekly-average line, a dashed goal line under them, and a marker that snaps to the nearest day. A new metric, unit or window moves the marks to their new places. */
export function TrendChart({
  end,
  goalLine,
  metric,
  points,
  series,
  start,
  weeks,
}: TrendChartProps) {
  const { language, t } = useLanguage()
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(FALLBACK_WIDTH)
  const [selection, setSelection] = useState<{
    date: string
    view: string
  } | null>(null)
  const clipId = useId()
  const view = `${series}-${start}-${end}`
  const hold = useHoldToInspect(hostRef)
  const { decimals, unit } = metric

  useLayoutEffect(() => {
    const host = hostRef.current

    if (!host) {
      return
    }

    const measure = () => setWidth(host.clientWidth || FALLBACK_WIDTH)

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(host)

    return () => observer.disconnect()
  }, [])

  // The goal line widens the axis, so a target away from the data stays in view
  const axis = getYAxis([
    ...points.map((point) => point.value),
    ...goalLine.flatMap((segment) =>
      segment.points.map((point) => point.value),
    ),
  ])
  const span = Math.max(1, daysBetween(start, end))
  const plotLeft = MARGIN.left + PLOT_PAD
  const plotRight = width - MARGIN.right - PLOT_PAD
  const plotX = (fraction: number) =>
    plotLeft + fraction * (plotRight - plotLeft)
  const plotY = (fraction: number) =>
    HEIGHT -
    MARGIN.bottom -
    PLOT_PAD -
    fraction * (HEIGHT - MARGIN.bottom - MARGIN.top - 2 * PLOT_PAD)
  const x = (offset: number) => plotX(offset / span)
  const y = (value: number) => plotY((value - axis.min) / (axis.max - axis.min))
  const pointX = (point: MetricPoint) => x(daysBetween(start, point.date))
  const frame = useChartMotion(
    getChartFrame({ axis, end, goalLine, points, series, start, weeks }),
    view,
  )
  const toPolyline = (marks: ChartMark[]) =>
    marks.map((mark) => `${plotX(mark.x)},${plotY(mark.y)}`).join(" ")
  const tickDecimals = axis.step < 1 ? 1 : 0
  const long = span > LONG_RANGE_DAYS
  const average =
    points.reduce((sum, point) => sum + point.value, 0) / points.length
  // Resolved by date so a refetch never leaves a stale point selected; a new view starts with none.
  const selected =
    selection?.view === view
      ? (points.find((point) => point.date === selection.date) ?? null)
      : null
  const selectedWeek = selected
    ? weeks.find(
        (week) =>
          week.weekStartDate === getWeekRange(selected.date).weekStartDate,
      )
    : undefined

  function select(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const pointerX = (event.clientX - rect.left) * (width / rect.width)
    let nearest = points[0]

    for (const point of points) {
      if (
        Math.abs(pointX(point) - pointerX) <
        Math.abs(pointX(nearest) - pointerX)
      ) {
        nearest = point
      }
    }

    setSelection({ date: nearest.date, view })
  }

  return (
    <>
      <div
        aria-live="off"
        className="mb-2 min-h-6 text-sm text-muted-foreground"
        data-testid="trend-readout"
      >
        {selected && selectedWeek ? (
          <>
            <b className="font-semibold text-foreground">
              {formatRowDate(language, selected.date)}
            </b>{" "}
            ·{" "}
            <span className="tabular-nums">
              {formatFixed(language, selected.value, decimals)} {unit}
            </span>{" "}
            · {t("trends.chart.weekAverage")}{" "}
            <span className="tabular-nums">
              {formatFixed(language, selectedWeek.average, decimals)}
            </span>
          </>
        ) : (
          t("trends.chart.hint")
        )}
      </div>

      <div
        className="relative h-chart animate-in touch-pan-y duration-200 select-none fade-in-0 touch-callout-none"
        ref={hostRef}
      >
        <svg
          className="block h-chart w-full select-none touch-callout-none"
          aria-label={t("trends.chart.label", {
            metric: metric.label(t),
            unit,
            value: formatFixed(language, average, decimals),
          })}
          data-testid="trend-chart"
          height={HEIGHT}
          onPointerCancel={hold.end}
          onPointerDown={(event) => {
            hold.start()
            select(event)
          }}
          onPointerMove={select}
          onPointerUp={hold.end}
          role="img"
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width={width}
        >
          <clipPath id={clipId}>
            <rect
              height={HEIGHT - MARGIN.top - MARGIN.bottom}
              width={width - MARGIN.left - MARGIN.right}
              x={MARGIN.left}
              y={MARGIN.top}
            />
          </clipPath>

          {/* Keyed so the new grid and labels fade in while the marks move. */}
          <g className="duration-200 animate-in fade-in-0" key={view}>
            {axis.ticks.map((tick) => (
              <g key={tick}>
                <line
                  className="stroke-border"
                  x1={MARGIN.left}
                  x2={width - MARGIN.right}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text
                  className="fill-muted-foreground text-xs tabular-nums"
                  textAnchor="end"
                  x={MARGIN.left - 6}
                  y={y(tick) + 4}
                >
                  {formatFixed(language, tick, tickDecimals)}
                </text>
              </g>
            ))}

            {[0, 1 / 3, 2 / 3, 1].map((fraction, index) => {
              const offset = Math.round(span * fraction)

              return (
                <text
                  className="fill-muted-foreground text-xs tabular-nums"
                  key={fraction}
                  textAnchor={
                    index === 0 ? "start" : index === 3 ? "end" : "middle"
                  }
                  x={x(offset)}
                  y={HEIGHT - 6}
                >
                  {formatAxisDate(language, addDays(start, offset), long)}
                </text>
              )
            })}
          </g>

          <g clipPath={`url(#${clipId})`}>
            {frame.goals.map((goal) => (
              <polyline
                className="stroke-goal"
                data-testid="goal-line"
                fill="none"
                key={goal.id}
                opacity={goal.opacity}
                points={toPolyline(goal.marks)}
                strokeDasharray="6 4"
                strokeWidth={1.5}
              />
            ))}

            {frame.dots.map((dot) => (
              <circle
                cx={plotX(dot.x)}
                cy={plotY(dot.y)}
                className={
                  dot.pending
                    ? "fill-transparent stroke-muted-foreground"
                    : "fill-muted-foreground"
                }
                data-pending={dot.pending ? "" : undefined}
                key={dot.key}
                opacity={0.75 * dot.opacity}
                r={points.length > DENSE_POINTS ? 1.6 : 2.6}
                strokeWidth={dot.pending ? 1.5 : undefined}
              />
            ))}

            <polyline
              className="stroke-primary"
              data-testid="weekly-line"
              fill="none"
              points={toPolyline(frame.line)}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
            />

            {weeks.length <= MAX_WEEKLY_DOTS
              ? frame.line.map((week) => (
                  <circle
                    cx={plotX(week.x)}
                    cy={plotY(week.y)}
                    className="fill-primary stroke-card"
                    key={week.key}
                    opacity={week.opacity}
                    r={3.8}
                    strokeWidth={2}
                  />
                ))
              : null}
          </g>

          {selected ? (
            <>
              <line
                data-testid="trend-marker"
                className="stroke-muted-foreground"
                strokeWidth={1}
                x1={pointX(selected)}
                x2={pointX(selected)}
                y1={MARGIN.top}
                y2={HEIGHT - MARGIN.bottom}
              />
              <circle
                cx={pointX(selected)}
                cy={y(selected.value)}
                className="fill-card stroke-primary"
                r={5}
                strokeWidth={2.5}
              />
            </>
          ) : null}

          <rect
            fill="transparent"
            height={HEIGHT}
            width={width - MARGIN.left}
            x={MARGIN.left}
            y={0}
          />
        </svg>
      </div>

      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span>
          <i className="mr-2 inline-block size-2 rounded-full bg-muted-foreground align-middle" />
          Dia
        </span>
        <span>
          <i className="mr-2 inline-block h-1 w-4 rounded-sm bg-primary align-middle" />
          {t("trends.legend.weekly")}
        </span>
        {goalLine.length > 0 ? (
          <span>
            <i className="mr-2 inline-block w-4 border-t-2 border-dashed border-goal align-middle" />
            {t("trends.legend.goal")}
          </span>
        ) : null}
      </div>
    </>
  )
}
