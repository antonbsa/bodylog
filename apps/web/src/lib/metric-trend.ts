import type { Goal } from "@contracts/goals"
import { getGoalLine, type GoalLineSegment } from "@/lib/goal-line"
import type { MarkedTrendPoint } from "@/lib/outbox-overlay"
import {
  getMetricPoints,
  getTrendMetric,
  getTrendWindow,
  getWeeklyAverages,
  MIN_TREND_POINTS,
  type TrendMetric,
  type TrendMetricKey,
  type TrendPeriod,
  type TrendUnit,
  type TrendWindow,
  type WeeklyAverage,
} from "@/lib/trend-metrics"
import type { Units } from "@/lib/units"

export type MetricTrend = {
  goalLine: GoalLineSegment[]
  /** False with too few records in the period to draw or average. */
  hasEnough: boolean
  metric: TrendMetric
  weeks: WeeklyAverage[]
  window: TrendWindow
}

/** Everything drawn for one averaged metric over a period: Trends on narrow screens and Home on wide ones both read it here, so they can't disagree. */
export function getMetricTrend({
  goals,
  metricKey,
  period,
  points,
  today,
  unit,
  units,
}: {
  goals: readonly Goal[]
  metricKey: TrendMetricKey
  period: TrendPeriod
  points: MarkedTrendPoint[]
  today: string
  unit: TrendUnit
  units: Units
}): MetricTrend {
  const window = getTrendWindow(
    getMetricPoints(points, metricKey, unit, units),
    period,
    today,
  )

  return {
    goalLine: getGoalLine(
      goals,
      metricKey,
      unit,
      window.start,
      window.end,
      units,
    ),
    hasEnough: window.points.length >= MIN_TREND_POINTS,
    metric: getTrendMetric(metricKey, unit, units),
    weeks: getWeeklyAverages(window.points, window.start),
    window,
  }
}
