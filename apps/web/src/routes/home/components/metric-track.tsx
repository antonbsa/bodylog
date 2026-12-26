import { useMemo } from "react"

import { UnitToggle } from "@/components/unit-toggle"
import { VariationBadge } from "@/components/variation-badge"
import { useGoal } from "@/hooks/use-goal"
import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { getVariationChip } from "@/lib/dashboard-summary"
import { getChipTone } from "@/lib/goal-tone"
import { getMetricTrend } from "@/lib/metric-trend"
import { formatFixed, formatOneDecimal } from "@/lib/number-format"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import {
  getPeriodAverage,
  hasUnitChoice,
  type TrendMetricKey,
  type TrendPeriod,
  type TrendUnit,
} from "@/lib/trend-metrics"
import { getWeeklyAveragesTable } from "@/lib/trend-tables"
import { toDisplayValueOrNull } from "@/lib/units"
import { cn } from "@/lib/utils"
import { MetricTrackChart } from "@/routes/home/components/metric-track-chart"
import {
  TrackFacts,
  TrackMessage,
  TrackName,
  TrackRow,
  trackSwapClass,
} from "@/routes/home/components/track-row"
import { getPeriodChange, getPeriodName } from "@/routes/home/lib/period-change"
import type { TimeAxis } from "@/routes/home/lib/time-axis"
import type { TrackMode } from "@/routes/home/lib/track-geometry"
import type { WeeklyDashboard } from "@contracts/dashboard"
import type { Goal } from "@contracts/goals"

const MISSING = "—"

/** The weekly average behind a metric shown as a mass. */
const MASS_AVERAGES = {
  bodyFatPercentage: "bodyFatKg",
  musclePercentage: "muscleKg",
} as const

/** A metric read by its average: this week's against the last, and its line over the period. */
export function MetricTrack({
  axis,
  chartWidth,
  dashboard,
  date,
  goals,
  metricKey,
  mode,
  onToggle,
  onUnitChange,
  period,
  points,
  unit,
}: {
  axis: TimeAxis
  chartWidth: number
  dashboard: WeeklyDashboard
  /** The day pointed at. */
  date: string | null
  goals: readonly Goal[]
  metricKey: TrendMetricKey
  mode: TrackMode
  onToggle: () => void
  onUnitChange: (unit: TrendUnit) => void
  period: TrendPeriod
  points: MarkedTrendPoint[]
  unit: TrendUnit
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  // A goal that is loading or failed to load leaves the chip neutral.
  const goal = useGoal().data?.goal
  const isMass = unit === "mass" && hasUnitChoice(metricKey)
  const trend = useMemo(
    () =>
      getMetricTrend({
        goals,
        metricKey,
        period,
        points,
        today: axis.today,
        unit,
        units,
      }),
    [axis.today, goals, metricKey, period, points, unit, units],
  )
  const { hasEnough, metric, weeks, window } = trend

  const averageKey =
    isMass &&
    (metricKey === "bodyFatPercentage" || metricKey === "musclePercentage")
      ? MASS_AVERAGES[metricKey]
      : metricKey
  const current = dashboard.current.averages[averageKey]
  const previous = dashboard.previous.averages[averageKey]
  const toShown = (value: number | null) =>
    toDisplayValueOrNull(isMass ? "weightKg" : metricKey, value, units)
  const shown = toShown(current)
  const chip = getVariationChip(
    language,
    shown,
    toShown(previous),
    metric.changeUnit,
  )
  const badge = (
    <VariationBadge
      chip={chip}
      tone={
        isMass
          ? "neutral"
          : getChipTone(metricKey, chip, { current, previous }, goal)
      }
    />
  )
  const label = metric.label(t)
  const average = shown === null ? MISSING : formatOneDecimal(language, shown)
  const averageUnit =
    shown === null ? null : (
      <span className="ml-1 text-xs font-medium tracking-normal text-muted-foreground">
        {metric.unit}
      </span>
    )

  return (
    <TrackRow
      chart={
        hasEnough ? (
          <MetricTrackChart
            axis={axis}
            day={
              date === null
                ? null
                : {
                    date,
                    point: window.points.find((point) => point.date === date),
                  }
            }
            mode={mode}
            series={`${metric.key}-${unit}`}
            trend={trend}
            width={chartWidth}
          />
        ) : (
          <TrackMessage>{t("trends.notEnough")}</TrackMessage>
        )
      }
      details={
        <>
          <div className="flex items-center justify-between gap-2 pr-2">
            <span
              className="text-3xl font-semibold tracking-tight tabular-nums"
              data-slot="track-average"
            >
              {average}
              {averageUnit}
            </span>
            {hasUnitChoice(metricKey) ? (
              <div className="w-field">
                <UnitToggle onChange={onUnitChange} unit={unit} />
              </div>
            ) : null}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground">
            {badge}
            {t("home.tracks.previousWeek")}
          </div>
          {hasEnough ? (
            <TrackFacts
              facts={[
                {
                  label: getPeriodName(language, period, window, axis.today),
                  value: getPeriodChange(language, weeks, metric),
                },
                {
                  label: t("trends.table.average"),
                  value: `${formatFixed(
                    language,
                    getPeriodAverage(window.points),
                    metric.decimals,
                  )} ${metric.unit}`,
                },
              ]}
            />
          ) : null}
        </>
      }
      icon={metricKey}
      label={label}
      mode={mode}
      onToggle={onToggle}
      summary={
        mode === "dim" ? (
          <span className="grid w-full grid-cols-2 items-baseline">
            <TrackName icon={metricKey} label={label} withCaret={false} />
            <span
              className={cn(
                "text-sm font-semibold tabular-nums",
                trackSwapClass,
              )}
              key={mode}
            >
              {average}
              {averageUnit}
            </span>
          </span>
        ) : (
          <span className="grid w-full grid-cols-2 items-center">
            <span>
              <TrackName icon={metricKey} label={label} />
              <span
                className={cn(
                  "block text-xl font-semibold tabular-nums",
                  trackSwapClass,
                )}
                key={mode}
              >
                {average}
                {averageUnit}
              </span>
            </span>
            <span className={trackSwapClass}>{badge}</span>
          </span>
        )
      }
      table={
        hasEnough
          ? {
              content: getWeeklyAveragesTable(language, metric, weeks),
              title: t("home.tracks.weeklyTable"),
            }
          : null
      }
    />
  )
}
