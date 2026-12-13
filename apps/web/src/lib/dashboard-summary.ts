import {
  JOINT_KEYS,
  jointMetricKey,
  jointOfMetricKey,
  isJointMetricKey,
  type JointMetricKey,
} from "@domain/joints"
import { addDays } from "@domain/date"
import { variationOf } from "@domain/week-comparison"
import type { Language } from "@contracts/auth"
import type {
  WeeklyAverages,
  WeeklyDashboard,
  WeekSummary,
} from "@contracts/dashboard"
import {
  jointCatalogEntry,
  METRIC_CATALOG,
  withAccountUnits,
} from "@/lib/metric-catalog"
import type { Units } from "@/lib/units"
import { formatFixed } from "@/lib/number-format"

export const WEEKLY_TARGET_DAYS = 7

const DAY_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"]

export type WeeklyMetric = {
  /** Unit of the variation chip. */
  changeUnit: string
  key: Exclude<keyof WeeklyAverages, "jointPain"> | JointMetricKey
  label: string
  /** Unit shown next to the average. */
  unit: string
}

/** Rows of the weekly card, in display order. */
export const WEEKLY_METRICS: WeeklyMetric[] = (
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
).map((key) => {
  const { changeUnit, label, unit } = METRIC_CATALOG[key]

  return { changeUnit, key, label, unit }
})

/** The weekly rows with the weight and waist units of the account. */
export function weeklyMetricsIn(units: Units): WeeklyMetric[] {
  return WEEKLY_METRICS.map((metric) =>
    withAccountUnits(metric.key, metric, units),
  )
}

/** A week's average for a scalar metric or a joint's row; null when the week has none. */
export function getWeeklyAverage(
  averages: WeeklyAverages | undefined,
  key: WeeklyMetric["key"],
): number | null {
  if (isJointMetricKey(key)) {
    return averages?.jointPain[jointOfMetricKey(key)] ?? null
  }

  return averages?.[key] ?? null
}

/** One row per joint with a level in either week the card compares, in catalog order. */
export function getJointWeeklyMetrics(
  dashboard: WeeklyDashboard | null,
): WeeklyMetric[] {
  if (dashboard === null) {
    return []
  }

  return JOINT_KEYS.filter(
    (joint) =>
      dashboard.current.averages.jointPain[joint] !== undefined ||
      dashboard.previous.averages.jointPain[joint] !== undefined,
  ).map((joint) => {
    const { changeUnit, label, unit } = jointCatalogEntry(joint)

    return { changeUnit, key: jointMetricKey(joint), label, unit }
  })
}

export type VariationChip = {
  direction: "down" | "none" | "stable" | "up"
  text: string
}

/** Neutral chip text phrasing the domain Variation at the displayed precision (`decimals`). */
export function getVariationChip(
  language: Language,
  current: number | null | undefined,
  previous: number | null | undefined,
  unit: string,
  decimals = 1,
): VariationChip {
  const { direction, change } = variationOf(current, previous, decimals)

  if (direction === "none") {
    return { direction, text: "Sem comparação" }
  }

  if (direction === "stable") {
    return { direction, text: "Estável" }
  }

  const word = direction === "up" ? "Subiu" : "Caiu"

  return {
    direction,
    text: `${word} ${formatFixed(language, Math.abs(change), decimals)} ${unit}`,
  }
}

export type WeekDay = {
  date: string
  isToday: boolean
  letter: string
  status: "future" | "missing" | "recorded"
}

/** The seven days of a week (Monday to Sunday) with their dot state. */
export function getWeekDays(week: WeekSummary, today: string): WeekDay[] {
  const recorded = new Set(week.recordedDates)

  return DAY_LETTERS.map((letter, index) => {
    const date = addDays(week.weekStartDate, index)

    return {
      date,
      isToday: date === today,
      letter,
      status: recorded.has(date)
        ? "recorded"
        : date > today
          ? "future"
          : "missing",
    }
  })
}
