import type { Language } from "@contracts/auth"
import type { MessageKey, Translate } from "@domain/messages"
import {
  jointCatalogEntry,
  METRIC_CATALOG,
  withAccountUnits,
} from "@/lib/metric-catalog"
import { METRIC_UNITS, toDisplayValue, type Units } from "@/lib/units"
import { getVariationChip, type VariationChip } from "@/lib/dashboard-summary"
import {
  JOINT_KEYS,
  isJointMetricKey,
  jointMetricKey,
  jointOfMetricKey,
  type JointMetricKey,
} from "@domain/joints"
import { addDays, daysBetween } from "@domain/date"
import { calculateDerivedValues } from "@domain/measurement"
import { average } from "@domain/numeric"
import { getWeekRange } from "@domain/week-range"
import type { JointKey } from "@contracts/measurements"
import type { TrendPoint } from "@contracts/trends"

export type TrendMetricKey =
  | Exclude<
      keyof TrendPoint,
      "bmi" | "date" | "jointPain" | "restingMetabolismKcal"
    >
  | JointMetricKey

/** Unit for body fat and muscle: share of the weight, or the mass it adds up to, in the account's weight unit. */
export type TrendUnit = "%" | "mass"

/** Metrics that can be shown as a mass as well as in %. */
export function hasUnitChoice(key: TrendMetricKey): boolean {
  return key === "bodyFatPercentage" || key === "musclePercentage"
}

export type TrendMetric = {
  /** Unit of the comparison chip. */
  changeUnit: string
  decimals: number
  key: TrendMetricKey
  label: (t: Translate) => string
  /** Unit shown next to values. */
  unit: string
}

export const TREND_METRICS: TrendMetric[] = (
  [
    "weightKg",
    "bodyFatPercentage",
    "musclePercentage",
    "waistCm",
    "sleepHours",
    "disposition",
    "energy",
    "alcohol",
  ] as const
).map((key) => ({ ...METRIC_CATALOG[key], key }))

export const JOINT_PAIN_SELECTION = "jointPain"

/** What the metric picker selects: a metric, or the joint pain group whose joint is picked apart. */
export type TrendSelection =
  | Exclude<TrendMetricKey, JointMetricKey>
  | typeof JOINT_PAIN_SELECTION

/** Joints with a level in the records, in catalog order. */
export function getRecordedJoints(
  points: TrendPoint[] | undefined,
): JointKey[] {
  return JOINT_KEYS.filter((joint) =>
    points?.some((point) => point.jointPain[joint] !== undefined),
  )
}

/** The metric a selection plots; the joint only matters for joint pain. */
export function getSelectionMetricKey(
  selection: TrendSelection,
  joint: JointKey | undefined,
): TrendMetricKey {
  return selection === JOINT_PAIN_SELECTION
    ? jointMetricKey(joint ?? JOINT_KEYS[0])
    : selection
}

function jointTrendMetric(joint: JointKey): TrendMetric {
  return { ...jointCatalogEntry(joint), key: jointMetricKey(joint) }
}

/** The metric as shown for the unit; mass only applies to body fat and muscle. */
export function getTrendMetric(
  key: TrendMetricKey,
  unit: TrendUnit,
  units: Units = METRIC_UNITS,
): TrendMetric {
  const joint = jointOfMetricKey(key)

  if (joint !== null) {
    return jointTrendMetric(joint)
  }

  const metric =
    TREND_METRICS.find((item) => item.key === key) ?? TREND_METRICS[0]

  return unit === "mass" && hasUnitChoice(key)
    ? { ...metric, changeUnit: units.weight, unit: units.weight }
    : withAccountUnits(key, metric, units)
}

export type TrendPeriod = "14" | "30" | "90" | "365" | "all"

export const TREND_PERIODS: Array<{
  labelKey: MessageKey
  value: TrendPeriod
}> = [
  { labelKey: "trends.period.14", value: "14" },
  { labelKey: "trends.period.30", value: "30" },
  { labelKey: "trends.period.90", value: "90" },
  { labelKey: "trends.period.365", value: "365" },
  { labelKey: "trends.period.all", value: "all" },
]

/** Fewer in-window points than this show the "not enough data" card. */
export const MIN_TREND_POINTS = 3

/** `pending` marks a point from a change still waiting to sync, which the weekly averages leave out. */
export type MetricPoint = { date: string; pending?: true; value: number }

export type TrendWindow = {
  /** The metric's first record anywhere, or null without data. */
  firstDate: string | null
  /** True when the metric starts after the period's start, so the chart starts at its first record. */
  clipped: boolean
  end: string
  points: MetricPoint[]
  start: string
}

export type WeeklyAverage = {
  average: number
  count: number
  /** Mean day offset of the week's points from the window start; where the chart plots the average. */
  offset: number
  weekEndDate: string
  weekStartDate: string
}

/** Unrounded mean: `offset` is a plot coordinate, not a displayed average. */
function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Points that have a value for the metric in the account's units, oldest first as received; as a mass, days without weight or the percentage are left out. */
export function getMetricPoints(
  points: Array<TrendPoint & { pending?: true }>,
  metric: TrendMetricKey,
  unit: TrendUnit = "%",
  units: Units = METRIC_UNITS,
): MetricPoint[] {
  if (unit === "mass" && hasUnitChoice(metric)) {
    return points.flatMap((point) => {
      if (point.weightKg === null) {
        return []
      }

      const derived = calculateDerivedValues(
        {
          bodyFatPercentage: point.bodyFatPercentage,
          musclePercentage: point.musclePercentage,
          weightKg: point.weightKg,
        },
        null,
      )
      const value =
        metric === "bodyFatPercentage" ? derived.bodyFatKg : derived.muscleKg

      return value === null
        ? []
        : [
            {
              date: point.date,
              pending: point.pending,
              value: toDisplayValue("weightKg", value, units),
            },
          ]
    })
  }

  return points.flatMap((point) => {
    const value = isJointMetricKey(metric)
      ? (point.jointPain[jointOfMetricKey(metric)] ?? null)
      : point[metric]

    return value === null
      ? []
      : [
          {
            date: point.date,
            pending: point.pending,
            value: toDisplayValue(metric, value, units),
          },
        ]
  })
}

/** The metric's most recent recorded value in the unit; null without data. */
export function getLastValue(
  points: TrendPoint[],
  metric: TrendMetricKey,
  unit: TrendUnit,
  units: Units = METRIC_UNITS,
): number | null {
  return getMetricPoints(points, metric, unit, units).at(-1)?.value ?? null
}

/** Window ending today; clipped to the first record when the history is shorter than the period. */
export function getTrendWindow(
  metricPoints: MetricPoint[],
  period: TrendPeriod,
  today: string,
): TrendWindow {
  const firstDate = metricPoints[0]?.date ?? null
  let start: string
  let clipped = false

  if (period === "all") {
    start = firstDate ?? addDays(today, -13)
  } else {
    start = addDays(today, -(Number(period) - 1))

    if (firstDate !== null && firstDate > start) {
      start = firstDate
      clipped = true
    }
  }

  return {
    clipped,
    end: today,
    firstDate,
    points: metricPoints.filter(
      (point) => point.date >= start && point.date <= today,
    ),
    start,
  }
}

/** Monday-start weeks, oldest first, each the plain mean of its in-window points. */
export function getWeeklyAverages(
  points: MetricPoint[],
  start: string,
): WeeklyAverage[] {
  const byWeek = new Map<string, MetricPoint[]>()

  for (const point of points) {
    if (point.pending) {
      continue
    }

    const { weekStartDate: weekStart } = getWeekRange(point.date)

    byWeek.set(weekStart, [...(byWeek.get(weekStart) ?? []), point])
  }

  return [...byWeek.keys()].sort().map((weekStartDate) => {
    const weekPoints = byWeek.get(weekStartDate) ?? []

    return {
      average: average(weekPoints.map((point) => point.value)) as number,
      count: weekPoints.length,
      offset: mean(weekPoints.map((point) => daysBetween(start, point.date))),
      weekEndDate: getWeekRange(weekStartDate).weekEndDate,
      weekStartDate,
    }
  })
}

export function getPeriodAverage(points: MetricPoint[]): number {
  return average(
    points.filter((point) => !point.pending).map((point) => point.value),
  ) as number
}

/** Last week's average against the first; "No comparison" with fewer than two weeks. */
export function getWindowChip(
  language: Language,
  weeks: WeeklyAverage[],
  metric: TrendMetric,
): VariationChip {
  if (weeks.length < 2) {
    return getVariationChip(language, null, null, metric.changeUnit)
  }

  return getVariationChip(
    language,
    weeks[weeks.length - 1].average,
    weeks[0].average,
    metric.changeUnit,
    metric.decimals,
  )
}

/** Step of 1, 2, 5 or 10 times a power of ten that is at least `raw`. */
export function getNiceStep(raw: number): number {
  const power = Math.pow(10, Math.floor(Math.log10(raw)))
  const fraction = raw / power

  return (
    (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power
  )
}

/** Y axis range and tick values, with a minimum span so a flat line still has a grid. */
export function getYAxis(values: number[]): {
  max: number
  min: number
  step: number
  ticks: number[]
} {
  let min = Math.min(...values)
  let max = Math.max(...values)
  // Widening a flat series must not push a non-negative one (pain, alcohol) below 0.
  const isNonNegative = min >= 0

  if (max - min < 0.5) {
    max += 0.5
    min -= 0.5
  }

  const step = getNiceStep((max - min) / 4)
  const tickMin = Math.max(
    Math.floor(min / step + 1e-9) * step,
    isNonNegative ? 0 : -Infinity,
  )
  const tickMax = Math.ceil(max / step - 1e-9) * step
  const ticks: number[] = []

  for (let tick = tickMin; tick <= tickMax + 1e-9; tick += step) {
    ticks.push(tick)
  }

  return { max: tickMax, min: tickMin, step, ticks }
}
