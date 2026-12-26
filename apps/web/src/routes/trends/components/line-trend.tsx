import { Card } from "@/components/ui/card"
import { VariationBadge } from "@/components/variation-badge"
import { useLanguage } from "@/hooks/use-language"
import { useUnits } from "@/hooks/use-units"
import { formatDayMonth, getTodayIsoDate } from "@/lib/date-format"
import { formatFixed } from "@/lib/number-format"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import { cn } from "@/lib/utils"
import { TrendChart } from "@/routes/trends/components/trend-chart"
import { WeeklyAveragesTable } from "@/routes/trends/components/weekly-averages-table"
import { getGoalLine } from "@/routes/trends/lib/goal-line"
import {
  MIN_TREND_POINTS,
  getMetricPoints,
  getPeriodAverage,
  getTrendMetric,
  getTrendWindow,
  getWeeklyAverages,
  getWindowChip,
  type TrendMetricKey,
  type TrendPeriod,
  type TrendUnit,
} from "@/routes/trends/lib/trend-metrics"
import type { Goal } from "@contracts/goals"

/** A metric's values over the period: their average, the line chart and the weekly averages as a table. */
export function LineTrend({
  goals,
  loadedFade,
  metricKey,
  period,
  points,
  unit,
}: {
  goals: Goal[]
  loadedFade: string | undefined
  metricKey: TrendMetricKey
  period: TrendPeriod
  points: MarkedTrendPoint[]
  unit: TrendUnit
}) {
  const { language, t } = useLanguage()
  const units = useUnits()
  const metric = getTrendMetric(metricKey, unit, units)
  const window = getTrendWindow(
    getMetricPoints(points, metricKey, unit, units),
    period,
    getTodayIsoDate(),
  )

  if (window.points.length < MIN_TREND_POINTS) {
    return (
      <Card aria-label={t("trends.card.notEnough")} asChild className="py-4">
        <section>
          <div className="grid h-chart place-items-center px-3 text-center text-base text-muted-foreground">
            <div>
              {t("trends.notEnough")}
              {window.firstDate ? (
                <>
                  <br />
                  <span className="text-sm">
                    {t("trends.notEnough.since", {
                      date: formatDayMonth(language, window.firstDate),
                      metric: metric.label(t),
                    })}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </section>
      </Card>
    )
  }

  const weeks = getWeeklyAverages(window.points, window.start)
  const chip = getWindowChip(language, weeks, metric)
  const goalLine = getGoalLine(
    goals,
    metricKey,
    unit,
    window.start,
    window.end,
    units,
  )

  return (
    <>
      <Card
        aria-label={t("trends.card.summary")}
        asChild
        className={cn("py-4", loadedFade)}
      >
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="mb-1 block text-xs text-muted-foreground">
                {t("trends.periodAverage")}
              </span>
              <span className="text-2xl font-semibold tracking-tight">
                <span className="tabular-nums">
                  {formatFixed(
                    language,
                    getPeriodAverage(window.points),
                    metric.decimals,
                  )}
                </span>
                <span className="ml-1 text-xs font-medium text-muted-foreground">
                  {metric.unit}
                </span>
              </span>
            </div>
            <div className="text-right">
              <span className="mb-1 block text-xs text-muted-foreground">
                {t("trends.firstVsLast")}
              </span>
              <VariationBadge chip={chip} />
            </div>
          </div>
        </section>
      </Card>

      <Card aria-label={t("trends.card.chart")} asChild className="py-4">
        <section>
          <TrendChart
            end={window.end}
            goalLine={goalLine}
            metric={metric}
            points={window.points}
            series={`${metric.key}-${unit}`}
            start={window.start}
            weeks={weeks}
          />
          {window.points.some((point) => point.pending) ? (
            <p
              className="mt-3 text-xs text-muted-foreground"
              data-slot="pending-points-note"
            >
              {t("trends.pendingPoint")}
            </p>
          ) : null}
          {window.clipped && window.firstDate ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {t("trends.clipped", {
                date: formatDayMonth(language, window.firstDate),
                metric: metric.label(t),
              })}
            </p>
          ) : null}
        </section>
      </Card>

      <WeeklyAveragesTable metric={metric} weeks={weeks} />
    </>
  )
}
